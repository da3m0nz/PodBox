// API keys for the assistant live in the system keychain (Windows Credential Manager,
// macOS Keychain, the Secret Service on Linux), not in the WebView's localStorage.
// Android has no keychain here: the command reports "unavailable" and the interface
// keeps its earlier storage.

#[cfg(desktop)]
const SERVICE: &str = "io.github.da3m0nz.podbox";

#[cfg(desktop)]
fn entry(name: &str) -> Result<keyring::Entry, String> {
    // Only the names the interface uses, so the command can't touch other secrets.
    if name != "ai-api-key" {
        return Err("Unknown secret".into());
    }
    keyring::Entry::new(SERVICE, name).map_err(|e| e.to_string())
}

/// action: "get" returns the secret or null, "set" stores `value`, "delete" removes it.
#[tauri::command]
pub async fn secret(name: String, action: String, value: Option<String>) -> Result<Option<String>, String> {
    #[cfg(mobile)]
    {
        let _ = (name, action, value);
        Err("unavailable".into())
    }
    #[cfg(desktop)]
    tauri::async_runtime::spawn_blocking(move || {
        let entry = entry(&name)?;
        match action.as_str() {
            "get" => match entry.get_password() {
                Ok(secret) => Ok(Some(secret)),
                Err(keyring::Error::NoEntry) => Ok(None),
                Err(e) => Err(e.to_string()),
            },
            "set" => {
                let value = value.unwrap_or_default();
                if value.is_empty() {
                    return delete(&entry);
                }
                entry.set_password(&value).map_err(|e| e.to_string())?;
                Ok(None)
            }
            "delete" => delete(&entry),
            _ => Err("Unknown action".into()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(desktop)]
fn delete(entry: &keyring::Entry) -> Result<Option<String>, String> {
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}
