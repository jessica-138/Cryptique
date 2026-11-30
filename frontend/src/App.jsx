import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import "./App.css";
import { createEncryptedVault, decryptVault, encryptVault } from "./crypto";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [isLogin, setIsLogin] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  // stores the 2 values extered in master password setup
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmMasterPassword, setConfirmMasterPassword] = useState("");

  const [unlockPassword, setUnlockPassword] = useState("");   // Stores entered master password temporarily
  const [unlockError, setUnlockError] = useState("");         // Displays an incorrect password message
  const [unlockLoading, setUnlockLoading] = useState(false);  // 	Tracks the unlocking operation

  const [isVaultUnlocked, setIsVaultUnlocked] = useState(false);  // Tracks whether the vault is unlocked
  const [vault, setVault] = useState(null);           // 	Stores decrypted vault data in memory
  const [vaultKey, setVaultKey] = useState(null);     // 	Keeps the derived encryption key for future vault updates

  const [website, setWebsite] = useState("");
  const [entryUsername, setEntryUsername] = useState("");
  const [entryPassword, setEntryPassword] = useState("");
  const [entryNotes, setEntryNotes] = useState("");

  const [saveLoading, setSaveLoading] = useState(false);
  const [entryError, setEntryError] = useState("");

  const [editingId, setEditingId] = useState(null);

  const [visiblePasswords, setVisiblePasswords] = useState({});

  const passwordRules = [
    {
        label: "At least 8 characters",
        test: masterPassword.length >= 8
    },
    {
        label: "One uppercase letter (A-Z)",
        test: /[A-Z]/.test(masterPassword)
    },
    {
        label: "One lowercase letter (a-z)",
        test: /[a-z]/.test(masterPassword)
    },
    {
        label: "One number (0-9)",
        test: /[0-9]/.test(masterPassword)
    },
    {
        label: "One special character",
        test: /[^A-Za-z0-9\s]/.test(masterPassword)
    }
  ];

  const isPasswordValid = passwordRules.every(rule => rule.test);

  async function handleSubmit(event) {
    event.preventDefault();     // normaally, submitting an html form reloads the page. preventDefault() prevents the browser's default reloading 

    setMessage("");
    setError("");
    setLoading(true);

    const endpoint = isLogin ? "/login" : "/register";

    try {     // fetch() sends an HTTP request to a URL (here, to our FastAPI backend url)
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({        //  converts a JavaScript object into JSON text.
          email: email, 
          password: password,
        }),
      });

      const data = await response.json();   // converts the received response(from fastapi) from JSON to JS object

      if (!response.ok) {
        throw new Error(data.detail || "Something went wrong");
      }

      if (isLogin) {
        // Login successful. The browser receives the session cookie.
        const meResponse = await fetch(`${API_URL}/me`, {
          credentials: "include",
        });

        const meData = await meResponse.json();

        if (!meResponse.ok) {
          throw new Error(meData.detail || "Could not fetch user");
        }

        setUser(meData);
        setMessage("Login successful!");
      } else {
        setMessage("Registration successful! You can now log in.");

        // Switch to login form
        setIsLogin(true);
        setPassword("");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      const response = await fetch(`${API_URL}/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (response.ok) {
        setUser(null);
        setMessage("Logged out successfully");
        setEmail("");
        setPassword("");
        setIsVaultUnlocked(false);
        setVault(null);
        setVaultKey(null);
        setUnlockPassword("");
        setMasterPassword("");
        setConfirmMasterPassword("");
      }
    } catch (err) {
      setError("Could not log out");
    }
  }

  async function handleVaultSetup(event){
    event.preventDefault();

    setError("");
    setMessage("");

    //  Check whether passwords match
    if (masterPassword !== confirmMasterPassword) {
      setError("Master passwords do not match.");
      return;
    }
    
    // Check if master password is empty
    if(masterPassword.length === 0) {
      setError("Please enter a master password.");
      return;
    }

    // Check whether master password and account password are the same
    if (masterPassword === password) {
      setError("Master password must be different from your account password.");
      return;
    }
    
    // Check all password requirements.
    if (!isPasswordValid) {
      setError("Please satisfy all password requirements.");
      return;
    }


    setLoading(true);

    try{
      // Encrypt an empty vault in the browser
      const encryptedVault = await createEncryptedVault(masterPassword);

      // send encrypted data to FastAPI
      const response = await fetch(`${API_URL}/vault`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify(encryptedVault)
      });

      const data = await response.json();

      if(!response.ok) {
        throw new Error(data.detail || "Vault setup failed.");
      }

      // UPDATE REACT STATE
      setUser({
        ...user,
        vault_setup_complete: true
      });

      setMasterPassword("");
      setConfirmMasterPassword("");
      setMessage("Your vault has been created successfully!");
    } catch(err) {
          setError(err.message || "Something went wrong.");
    } finally {
          setLoading(false);
    }
  }

  async function handleUnlock(event) {
    event.preventDefault();

    setUnlockError("");
    setUnlockLoading(true);

    try {
        // 1. Retrieve encrypted vault from backend
        // send GET /vault to BACKEND or FASTAPI
        const response = await fetch(`${API_URL}/vault`, {
            method: "GET",
            credentials: "include"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Could not retrieve vault.");
        }

        // 2. Decrypt the vault using the master password
        let result;

        try {
            result = await decryptVault(data, unlockPassword);
        } catch {
            throw new Error("Incorrect master password. Please try again.");
        }

        // 3. Store decrypted vault and encryption key
        setVault(result.vault);
        setVaultKey(result.key);

        // 4. Unlock the vault
        setIsVaultUnlocked(true);

        // 5. Clear the password input
        setUnlockPassword("");

    } catch (error) {
        setUnlockError(error.message);
    } finally {
        setUnlockLoading(false);
    }
  }

  async function saveVault(updatedVault){
      try {
          // Encrypt the updated vault using the existing key
          const encryptedVault = await encryptVault(
              updatedVault,
              vaultKey
          );

          // Send encrypted data to the backend
          const response = await fetch(`${API_URL}/vault`, {
              method: "PUT",
              headers: {
                  "Content-Type": "application/json"
              },
              credentials: "include",
              body: JSON.stringify(encryptedVault)
          });

          const data = await response.json();

          if (!response.ok) {
              throw new Error(data.detail || "Could not save vault.");
          }

          // Update React state only after backend confirms success
          setVault(updatedVault);

          return true;

      } catch (err) {
          console.error("Save vault error:", err);
          throw err;
      }
  }

  async function handleAddPassword(e) {
      e.preventDefault();

      setEntryError("");
      setSaveLoading(true);

      try {
          let updatedEntries;

          if (editingId) {
              // EDIT an existing entry
              updatedEntries = vault.entries.map((entry) =>
                  entry.id === editingId
                      ? {
                          ...entry,
                          website,
                          username: entryUsername,
                          password: entryPassword,
                          notes: entryNotes
                      }
                      : entry
              );
          } else {
              // ADD a new entry
              const newEntry = {
                  id: crypto.randomUUID(),
                  website,
                  username: entryUsername,
                  password: entryPassword,
                  notes: entryNotes
              };

              updatedEntries = [...vault.entries, newEntry];
          }

          const updatedVault = {
              ...vault,
              entries: updatedEntries
          };

          await saveVault(updatedVault);

          // Clear form after successful saving
          setWebsite("");
          setEntryUsername("");
          setEntryPassword("");
          setEntryNotes("");
          setEditingId(null);

      } catch (err) {
          setEntryError(err.message || "Could not save password.");
      } finally {
          setSaveLoading(false);
      }
  }

  function handleEditPassword(entry){
    setEditingId(entry.id);

    setWebsite(entry.website);
    setEntryUsername(entry.username);
    setEntryPassword(entry.password);
    setEntryNotes(entry.notes);

    setEntryError("");
  }

    async function handleDeletePassword(id) {
      const confirmed = window.confirm(
          "Are you sure you want to delete this password?"
      );

      if (!confirmed) return;

      setEntryError("");
      setSaveLoading(true);

      try {
          const updatedVault = {       // MAIN LOGIC
              ...vault,                              // copies all existing properties of the vault
              entries: vault.entries.filter(         // filters and creates a new array only containing elements with entry.id != id
                  (entry) => entry.id !== id
              )
          };

          await saveVault(updatedVault);

          // If the deleted entry was being edited, reset the form
          if (editingId === id) {
              setEditingId(null);
              setWebsite("");
              setEntryUsername("");
              setEntryPassword("");
              setEntryNotes("");
          }

      } catch (err) {
          setEntryError(err.message || "Could not delete password.");
      } finally {
          setSaveLoading(false);
      }
  }

  function togglePasswordVisibility(id) {
    setVisiblePasswords(prev => ({
        ...prev,
        [id]: !prev[id]
    }));
  }

  return (
    <div className="app">
      <div className="card">
        <div className="brand">
        <h1>Cryptique</h1>
        <p>Your passwords, encrypted.</p>
        </div>


        {user ? (         // if user is logged in / registered already - DASHBOARD / MASTER PASSWORD SETUP PAGE
            user.vault_setup_complete ? (
                  isVaultUnlocked && vault ? (

                    // Dashboard — Vault successfully unlocked
                    <div>
                        <h2>Your Password Vault</h2>

                        <p>Welcome, {user.email}</p>
                        <p>Total passwords: {vault.entries.length}</p>

                        <h3>{editingId ? "Edit Password" : "Add a Password"}</h3>

                        <form onSubmit={handleAddPassword}>
                            <input
                                type="text"
                                placeholder="Website (e.g. github.com)"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                                required
                            />

                            <input
                                type="text"
                                placeholder="Username or email"
                                value={entryUsername}
                                onChange={(e) => setEntryUsername(e.target.value)}
                                required
                            />

                            <input
                                type="password"
                                placeholder="Password"
                                value={entryPassword}
                                onChange={(e) => setEntryPassword(e.target.value)}
                                required
                            />

                            <textarea
                                placeholder="Notes (optional)"
                                value={entryNotes}
                                onChange={(e) => setEntryNotes(e.target.value)}
                            />

                            {entryError && <p>{entryError}</p>}

                            <button type="submit" disabled={saveLoading}>
                                {saveLoading
                                    ? "Saving..."
                                    : editingId
                                        ? "Update Password"
                                        : "Save Password"}
                            </button>

                            {editingId && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingId(null);
                                        setWebsite("");
                                        setEntryUsername("");
                                        setEntryPassword("");
                                        setEntryNotes("");
                                        setEntryError("");
                                    }}
                                >
                                    Cancel Editing
                                </button>
                            )}
                        </form>

                        <div className="saved-passwords">
                            <h3>Saved Passwords</h3>

                            {vault.entries.length === 0 ? (
                                <p className="empty-vault">No passwords saved yet.</p>
                            ) : (
                              vault.entries.map((entry) => (
                                  <div className="password-entry" key={entry.id}>

                                      <h4 className="entry-website">
                                          {entry.website}
                                      </h4>

                                      <div className="entry-details">
                                          <p>
                                              <span>Username</span>
                                              {entry.username}
                                          </p>

                                          <p>
                                              <span>Password</span>
                                              {entry.password}
                                          </p>

                                          {entry.notes && (
                                              <p>
                                                  <span>Notes</span>
                                                  {entry.notes}
                                              </p>
                                          )}
                                      </div>

                                      <button onClick={() => handleEditPassword(entry)}>
                                          Edit
                                      </button>
                                      
                                      <button
                                          type="button"
                                          onClick={() => handleDeletePassword(entry.id)}
                                          disabled={saveLoading}
                                      >
                                          Delete
                                      </button>
                                  </div>
                              ))
                            )}
                      </div>  
                      
                      <div className="dashboard-actions">
                            <button
                                onClick={()=>{
                                  setIsVaultUnlocked(false);
                                  setVault(null);
                                  setVaultKey(null);
                                  setEditingId(null);
                                  setUnlockPassword("");
                                }}
                            >Lock Vault
                            </button>
                            
                            <button onClick={handleLogout}>
                                Logout
                            </button>

                            
                      </div>
                    </div>

                  ) : (
                // Vault Unlock Screen
                <div>
                    <h2>Unlock Cryptique</h2>
                    <p>Enter your master password to access your vault.</p>

                    <form onSubmit={handleUnlock}>

                        <input
                            type="password"
                            placeholder="Master password"
                            value={unlockPassword}
                            onChange={(e) => setUnlockPassword(e.target.value)}
                            required
                        />

                        <button type="submit" disabled={unlockLoading}>
                            {unlockLoading ? "Unlocking..." : "Unlock Vault"}
                        </button>

                    </form>
                    
                    <button onClick={handleLogout}>
                      Logout
                    </button>
                    
                    {unlockError && (
                        <p className="error">{unlockError}</p>
                    )}
                </div>

                
              )

            ) : (
                // Your existing Master Password Setup section stays here : (
                // Master Password Setup
                <div>
                    <h2>Create Your Master Password</h2>

                    <p>
                        This password encrypts your vault.
                        It is different from your account password.
                    </p>

                    <form onSubmit={handleVaultSetup}>

                        <input
                            type="password"
                            placeholder="Enter master password"
                            value={masterPassword}
                            onChange={(e) => setMasterPassword(e.target.value)}
                            required
                        />

                        <input
                            type="password"
                            placeholder="Confirm master password"
                            value={confirmMasterPassword}
                            onChange={(e) => setConfirmMasterPassword(e.target.value)}
                            required
                        />

                        <div className = "password-rules">
                          <p>Password must contain:</p>
                          {passwordRules.map((rule, index) => (
                            <div
                                key={index}
                                className={rule.test ? "rule valid" : "rule invalid"}
                            >
                                <span>{rule.test ? "✓" : "✗"}</span>
                                {rule.label}
                            </div>
                          ))}
                        </div>

                        <button type="submit" disabled={loading}>
                            {loading ? "Creating Vault..." : "Create Vault"}
                        </button>

                    </form>
                </div>

            )
        ) : (       // LOGIN / REGISTRATION FORM
          <>
            <h2>{isLogin ? "Login" : "Create Account"}</h2>

            <form onSubmit={handleSubmit}>
              <label>Email</label>

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Enter your email"
                required
              />

              <label>Password</label>

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
              />

              <button type="submit" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : isLogin
                  ? "Login"
                  : "Register"}
              </button>
            </form>

            <p className="switch-form">
              {isLogin
                ? "Don't have an account?"
                : "Already have an account?"}

              <button
                className="text-button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setMessage("");
                  setError("");
                }}
              >
                {isLogin ? "Register" : "Login"}
              </button>
            </p>
          </>
        )}

        {message && <p className="success">{message}</p>}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}

export default App;