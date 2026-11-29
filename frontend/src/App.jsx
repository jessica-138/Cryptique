import { useState } from "react";
import "./App.css";
import { createEncryptedVault, decryptVault } from "./crypto";

const API_URL = "http://localhost:8000";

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

  return (
    <div className="app">
      <div className="card">
        <div className="brand">
        <h1>Cryptique</h1>
        <p>Your passwords, encrypted.</p>
        </div>

        {user ? (         // if user is logged in / registered already - DASHBOARD / MASTER PASSWORD SETUP PAGE
            user.vault_setup_complete ? (
                  isVaultUnlocked ? (

                    // Dashboard — Vault successfully unlocked
                    <div>
                        <h2>Welcome to Cryptique!</h2>
                        <p>{user.email}</p>

                        <p>Vault unlocked successfully!</p>
                        <p>Saved passwords: {vault.entries.length}</p>

                        <button onClick={() => {
                            setIsVaultUnlocked(false);
                            setVault(null);
                            setVaultKey(null);
                            setUnlockPassword("");
                        }}>
                            Lock Vault
                        </button>

                        <button onClick={handleLogout}>
                            Logout
                        </button>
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