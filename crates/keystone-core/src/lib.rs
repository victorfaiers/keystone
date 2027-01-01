//! Keystone core: offline-first GCSE study engine.
//!
//! Pure Rust with no platform dependencies, so the same logic runs in the
//! server, the native apps and the WebAssembly web client.

pub mod ai;
pub mod curriculum;
pub mod model;
pub mod notes;
pub mod rev;
pub mod srs;
pub mod starter;
pub mod sync;
pub mod util;
pub mod vault;

pub use curriculum::{catalog, catalog_ref, CURRICULUM_VERSION};
pub use model::*;
pub use rev::{Clock, Rev};
pub use sync::{
    export_bundle_json, import_bundle_json, merge_records, records_from_workspace, workspace_id,
    MergeSummary, SyncRecord,
};
pub use vault::{
    apply_vault_plan, collect_vault_files, plan_vault_sync, safe_vault_path, sync_vault_folder, VaultFile,
    VaultPlan,
};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
