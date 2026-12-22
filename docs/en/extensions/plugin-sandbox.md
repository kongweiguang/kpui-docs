<!-- @author kongweiguang -->
# `SpecChunk` v1 Plugin Sandbox & Host Validation

Extensibility in a desktop workbench often requires mounting dynamic sidebars, cloud inspectors, or team-specific panels from out-of-process workers (IPC) or WebAssembly modules—without recompiling the host binary and **without ever letting a crashed, hung, or malicious plugin corrupt host memory or lose unsaved user work**.

In `kpui_ext`, KPUI strictly separates **wire transport (the open `PluginTransport` trait)** from **protocol and capability enforcement (the non-bypassable, host-owned `validate_spec_chunk` gate)**.

::: info Implementation Status
- **`v0.1` Compiled Contract Baseline**: Complete frozen `kpui_ext` wire schema (`40B SpecChunkHeader` + `32B SpecNodeRecordV1` + `16B SpecActionRecordV1` + UTF-8 string pool), exact-length & tree-topology `validate_spec_chunk` gate, `CapabilityPolicy`, and `PluginTransport`.
- **`M6` Engine Implementation Target**: Out-of-process IPC (Windows Job Objects / AppContainer) and Wasm (fuel-metered) `PluginTransport` hosts with live reconnect controllers.
:::

## 1. Why Validation Is Never a Plugin-Provided Trait

In KPUI's extension model, **`PluginTransport` is the sole open extension trait** for `kpui_ext` (supporting named pipes, Unix domain sockets, stdio subprocesses, or Wasm shared ring buffers).

**Validation (`validate_spec_chunk`) is 100% host-owned and non-bypassable.** Allowing a plugin to supply its own validator—or minting `ValidatedSpecChunk` before verifying every node and action record—would break the trust boundary. Only `validate_spec_chunk` can construct the opaque `ValidatedSpecChunk` token required to commit declarations into a sandboxed plugin `ScopeId`.

```mermaid
flowchart LR
    Worker["Out-of-Process Worker / Wasm Module"] -->|40B Header + 32B*N Nodes + 16B*A Actions + UTF-8 Pool| Transport["Open Seam: PluginTransport"]
    Transport --> Gate["Host-Owned Non-Bypassable: validate_spec_chunk"]
    Gate -->|Any Gate Fails: Emit KUI024| Fallback["Reject Candidate & Retain Last-Good Frame + Restart Banner"]
    Gate -->|All 10 Gates Pass| Token["Opaque Token: ValidatedSpecChunk"]
    Token --> Mount["Atomic Commit into Sandboxed Host ScopeId"]
```

## 2. Complete Frozen Little-Endian `SpecChunk` v1 Wire Schema

Because `#[repr(C)]` defines an in-memory ABI rather than a portable wire encoding, `SpecChunk` v1 specifies an **explicit four-section little-endian binary frame** whose total byte length must satisfy the exact equation:

$$\text{frame.len()} = 40 + \text{node\_count} \times 32 + \text{action\_count} \times 16 + \text{string\_bytes}$$

### A. 40-Byte `SpecChunkHeader` (Bytes `0..40`)

| Byte Offset | Field | Wire Type | Size | Invariant & Purpose |
| --- | --- | --- | --- | --- |
| `0..4` | `magic` | `[u8; 4]` | `4 B` | Exact ASCII magic `b"KPSP"` (`0x4B, 0x50, 0x53, 0x50`) |
| `4..6` | `version` | `u16` (LE) | `2 B` | Protocol major version, fixed at `1` |
| `6..8` | `flags` | `u16` (LE) | `2 B` | Frame mode & capability flags (full snapshot vs delta; unknown high bits must be `0`) |
| `8..12` | `plugin_generation` | `u32` (LE) | `4 B` | Session generation rejecting stale in-flight packets across restarts |
| `12..16` | `node_count` | `u32` (LE) | `4 B` | Emitted node record count, capped at **`<= 4,096`** |
| `16..24` | `base_revision` | `u64` (LE) | `8 B` | Host revision this frame builds upon (`0` for initial full snapshot) |
| `24..32` | `new_revision` | `u64` (LE) | `8 B` | Resulting revision; must satisfy `new_revision > base_revision` |
| `32..36` | `string_bytes` | `u32` (LE) | `4 B` | UTF-8 string pool byte length, capped at **`<= 262,144` (`256 KiB`)** |
| `36..38` | `action_count` | `u16` (LE) | `2 B` | Declared plugin action records, capped at **`<= 1,024`** |
| `38..40` | `reserved` | `u16` (LE) | `2 B` | Reserved alignment bytes; must be `0` |

### B. 32-Byte `SpecNodeRecordV1` (`node_count × 32 B`)

| Record Offset | Field | Wire Type | Size | Invariant & Purpose |
| --- | --- | --- | --- | --- |
| `0..8` | `node_key` | `u64` (LE) | `8 B` | Non-zero sibling-unique key (`NodeKey`) |
| `8..12` | `parent_index` | `u32` (LE) | `4 B` | `u32::MAX` for root index `0`; strictly `parent_index < i` for every node `i > 0` |
| `12..16` | `style_token` | `u32` (LE) | `4 B` | Sandboxed plugin style token index |
| `16..20` | `str_offset` | `u32` (LE) | `4 B` | Start byte offset into the trailing UTF-8 string pool (must fall on a scalar boundary) |
| `20..24` | `str_len` | `u32` (LE) | `4 B` | Byte slice length (`str_offset + str_len <= string_bytes` on valid scalar boundaries) |
| `24..26` | `action_slot` | `u16` (LE) | `2 B` | Bound index in the action record table (`u16::MAX` if unbound, else `< action_count`) |
| `26..28` | `prim_kind` | `u16` (LE) | `2 B` | Whitelisted safe UI primitive discriminant (container, text, button, input, list, canvas) |
| `28..30` | `width_q2` | `u16` (LE) | `2 B` | Quarter-pixel (`Q2`, `1/4 px`) fixed-point logical width (or `u16::MAX` auto sentinel; zero `NaN/Inf` surface) |
| `30..32` | `height_q2` | `u16` (LE) | `2 B` | Quarter-pixel (`Q2`, `1/4 px`) fixed-point logical height (or `u16::MAX` auto sentinel) |

### C. 16-Byte `SpecActionRecordV1` (`action_count × 16 B`) & UTF-8 String Pool

Immediately following the node table sit `action_count` fixed **16-byte `SpecActionRecordV1`** entries (encoding plugin-namespaced action IDs, required `CapabilityPolicy` bits, and inline 64-bit payloads/slice references), followed by `string_bytes` of UTF-8 text.

## 3. Ten Non-Bypassable Gates in `validate_spec_chunk`

Every incoming frame is validated in `< 50 µs` before touching kernel arenas. Any violation rejects the frame and emits `KUI024`:

1. **Exact Frame Length & Checked Arithmetic**: Verifies **`40 + node_count * 32 + action_count * 16 + string_bytes == frame.len()`** via `checked_mul` / `checked_add`, rejecting both incomplete header-only frames and trailing garbage bytes.
2. **Magic, Version & Reserved Bits**: Enforces `magic == b"KPSP"`, `version == 1`, unknown `flags == 0`, and `reserved == 0`.
3. **Hard Capacity Limits**: Enforces `node_count <= 4,096`, `action_count <= 1,024`, `string_bytes <= 256 KiB`, and **host-computed actual tree depth `<= 16`**.
4. **Strict Single-Parent Rooted Tree Topology**: Prevents exponential diamond-DAG expansion bombs by requiring root `0` (`parent_index == u32::MAX`) and `parent_index < i` with single-parent reachability for every `i > 0`.
5. **Sibling-Local `node_key` Uniqueness**: Rejects zero or duplicate sibling keys under any parent.
6. **Bounded `Q2` Geometry & Primitive Whitelist**: Rejects unknown `prim_kind` values and out-of-range dimensions.
7. **Whole-Pool & Per-Slice UTF-8 Scalar Boundaries**: Validates the string pool as UTF-8 and verifies every node's `(str_offset, str_len)` lands on UTF-8 character boundaries.
8. **Action Slot Bounds & Namespace Isolation**: Requires `action_slot == u16::MAX || action_slot < action_count` and confines all action IDs to `session.namespace_id()`.
9. **`CapabilityPolicy` Enforcement**: Checks every requested capability bit against the host's `CapabilityPolicy`.
10. **Generation & Revision Continuity**: Requires `plugin_generation == session.plugin_generation()`, `base_revision == session.committed_revision()`, and `new_revision > base_revision`.

## 4. `PluginTransport` Contract & Exact Wire-Length Verification

```rust ignore
/// Open byte-frame transport seam for out-of-process IPC or Wasm sandboxes.
pub trait PluginTransport: core::fmt::Debug {
    fn send(&mut self, frame: &[u8]) -> Result<(), TransportError>;

    fn try_receive(
        &mut self,
        output: &mut Vec<u8>,
    ) -> Result<ReceiveStatus, TransportError>;

    fn shutdown(&mut self) -> Result<(), TransportError>;
}

/// Host-owned, non-bypassable SpecChunk v1 validator minting ValidatedSpecChunk only on full validation.
pub fn validate_spec_chunk(
    bytes: &[u8],
    session: &PluginSession,
    policy: &CapabilityPolicy,
) -> Result<ValidatedSpecChunk, SpecValidationError>;
```

### Portable `40B + 32B*N + 16B*A + UTF-8` Frame Length Verifier (Compiles Today)

```rust
use kpui::prelude::*;

pub const HEADER_BYTES: usize = 40;
pub const NODE_RECORD_BYTES: usize = 32;
pub const ACTION_RECORD_BYTES: usize = 16;

/// Verifies the exact 4-section SpecChunk v1 little-endian wire frame equation.
pub fn check_exact_wire_frame_len(
    frame: &[u8],
    expected_base: Revision,
) -> Option<(u32, u16, &str)> {
    if frame.len() < HEADER_BYTES || &frame[0..4] != b"KPSP" {
        return None;
    }
    let version = u16::from_le_bytes([frame[4], frame[5]]);
    let node_count = u32::from_le_bytes([frame[12], frame[13], frame[14], frame[15]]);
    let base_rev = Revision(u64::from_le_bytes([
        frame[16], frame[17], frame[18], frame[19], frame[20], frame[21], frame[22], frame[23],
    ]));
    let new_rev = Revision(u64::from_le_bytes([
        frame[24], frame[25], frame[26], frame[27], frame[28], frame[29], frame[30], frame[31],
    ]));
    let string_bytes = u32::from_le_bytes([frame[32], frame[33], frame[34], frame[35]]);
    let action_count = u16::from_le_bytes([frame[36], frame[37]]);
    let reserved = u16::from_le_bytes([frame[38], frame[39]]);

    if version != 1 || reserved != 0 || base_rev != expected_base || new_rev <= base_rev {
        return None;
    }

    let nodes_len = (node_count as usize).checked_mul(NODE_RECORD_BYTES)?;
    let actions_len = usize::from(action_count).checked_mul(ACTION_RECORD_BYTES)?;
    let pool_start = HEADER_BYTES.checked_add(nodes_len)?.checked_add(actions_len)?;
    let exact_total = pool_start.checked_add(string_bytes as usize)?;

    if frame.len() != exact_total {
        return None;
    }
    let pool = core::str::from_utf8(&frame[pool_start..exact_total]).ok()?;
    Some((node_count, action_count, pool))
}

fn main() {
    let root_key = NodeKey::from_str("plugin/root");
    let mut valid_frame = Vec::with_capacity(40 + 32 + 16 + 5);
    valid_frame.extend_from_slice(b"KPSP");
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // version = 1
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // flags = FULL_SNAPSHOT
    valid_frame.extend_from_slice(&1_u32.to_le_bytes()); // plugin_generation = 1
    valid_frame.extend_from_slice(&1_u32.to_le_bytes()); // node_count = 1
    valid_frame.extend_from_slice(&Revision::ZERO.0.to_le_bytes());
    valid_frame.extend_from_slice(&Revision::INITIAL.0.to_le_bytes());
    valid_frame.extend_from_slice(&5_u32.to_le_bytes()); // string_bytes = 5 ("hello")
    valid_frame.extend_from_slice(&1_u16.to_le_bytes()); // action_count = 1
    valid_frame.extend_from_slice(&0_u16.to_le_bytes()); // reserved = 0

    // 1x 32B SpecNodeRecordV1 (node_key, parent_index, style_token, str_offset, str_len, action_slot, prim_kind, width_q2, height_q2)
    valid_frame.extend_from_slice(&root_key.0.to_le_bytes());
    valid_frame.extend_from_slice(&u32::MAX.to_le_bytes());
    valid_frame.extend_from_slice(&StyleId::DEFAULT.0.to_le_bytes());
    valid_frame.extend_from_slice(&0_u32.to_le_bytes());
    valid_frame.extend_from_slice(&5_u32.to_le_bytes());
    valid_frame.extend_from_slice(&0_u16.to_le_bytes());
    valid_frame.extend_from_slice(&0_u16.to_le_bytes());
    valid_frame.extend_from_slice(&480_u16.to_le_bytes());
    valid_frame.extend_from_slice(&128_u16.to_le_bytes());

    // 1x 16B SpecActionRecordV1 + 5B UTF-8 string pool
    valid_frame.extend_from_slice(&[0_u8; ACTION_RECORD_BYTES]);
    valid_frame.extend_from_slice(b"hello");

    assert_eq!(valid_frame.len(), 93);
    assert_eq!(
        check_exact_wire_frame_len(&valid_frame, Revision::ZERO),
        Some((1, 1, "hello"))
    );

    // Incomplete frames omitting node and action record tables are strictly rejected
    assert!(check_exact_wire_frame_len(&valid_frame[..45], Revision::ZERO).is_none());
}
```

When a plugin worker crashes, times out, or violates a wire invariant, the host atomically rejects the candidate frame while **retaining the last-good committed frame** on screen with a non-blocking reconnect banner, bumping `plugin_generation` cleanly when the worker restarts.
