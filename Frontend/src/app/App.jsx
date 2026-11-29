import { useEffect, useRef, useState } from "react";
import { Editor } from "@monaco-editor/react";
import { MonacoBinding } from "y-monaco";
import * as Y from "yjs";
import { SocketIOProvider } from "y-socket.io";
import { removeAwarenessStates } from "y-protocols/awareness";

const STORAGE_KEY = "monaco_room_username";

const USER_PALETTES = [
  { bg: "#fee2e2", text: "#7f1d1d", border: "#fca5a5" }, // Soft Rose
  { bg: "#ffedd5", text: "#7c2d12", border: "#fdba74" }, // Soft Peach
  { bg: "#fef3c7", text: "#78350f", border: "#fcd34d" }, // Soft Warm Yellow
  { bg: "#dcfce7", text: "#14532d", border: "#86efac" }, // Soft Mint Green
  { bg: "#cffafe", text: "#164e63", border: "#67e8f9" }, // Soft Sky/Cyan
  { bg: "#dbeafe", text: "#1e3a8a", border: "#93c5fd" }, // Soft Ice Blue
  { bg: "#ede9fe", text: "#4c1d95", border: "#c4b5fd" }, // Soft Lavender
  { bg: "#fce7f3", text: "#831843", border: "#f9a8d4" }, // Soft Blush Pink
  { bg: "#ccfbf1", text: "#134e4a", border: "#5eead4" }, // Soft Seafoam
  { bg: "#e0e7ff", text: "#312e81", border: "#a5b4fc" }, // Soft Periwinkle
];

function pickPalette(seed) {
  const str = String(seed || "");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return USER_PALETTES[Math.abs(hash) % USER_PALETTES.length];
}

function normalizeUsername(raw) {
  return (raw || "").toLowerCase();
}

function validateUsername(value) {
  const uname = normalizeUsername(value);

  if (!uname) {
    return "Warning: Username cannot be empty.";
  }
  if (/\s/.test(uname)) {
    return "Warning: Spaces are not allowed in a username.";
  }
  if (uname.length < 3) {
    return "Warning: Username must be at least 3 characters long.";
  }
  if (uname.length > 20) {
    return "Warning: Username cannot exceed 20 characters.";
  }
  if (!/^[a-z0-9._]+$/.test(uname)) {
    return "Warning: Only lowercase letters (a-z), numbers (0-9), dot (.), and underscore (_) are allowed.";
  }
  if (/^[._]|[._]$/.test(uname)) {
    return "Warning: Username cannot start or end with a dot (.) or underscore (_).";
  }
  if (/\.\.|__/.test(uname)) {
    return "Warning: Consecutive dots (..) or underscores (__) are not allowed.";
  }

  return "";
}

const App = () => {
  const editorRef = useRef(null);
  const bindingRef = useRef(null);
  const docRef = useRef(null);
  const providerRef = useRef(null);

  const [username, setUsername] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || "";
      const norm = normalizeUsername(saved);
      return validateUsername(norm) === "" ? norm : "";
    } catch {
      return "";
    }
  });
  const [nameInput, setNameInput] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || "";
      const norm = normalizeUsername(saved);
      return validateUsername(norm) === "" ? norm : "";
    } catch {
      return "";
    }
  });
  const [isEditingName, setIsEditingName] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || "";
      const norm = normalizeUsername(saved);
      return validateUsername(norm) !== "";
    } catch {
      return true;
    }
  });
  const [warningMsg, setWarningMsg] = useState("");
  const [hasInteracted, setHasInteracted] = useState(false);

  const [status, setStatus] = useState("disconnected");
  const [users, setUsers] = useState([]);
  const [localClientId, setLocalClientId] = useState(null);

  const getFullWarning = (rawValue) => {
    const cleanName = normalizeUsername(rawValue);
    const ruleWarning = validateUsername(cleanName);
    if (ruleWarning) return ruleWarning;

    const takenByAnotherUser = users.some(
      (u) => u.name === cleanName && u.clientId !== localClientId
    );
    if (takenByAnotherUser) {
      return `Warning: "${cleanName}" is already in use by another user. Pick a different one.`;
    }

    return "";
  };

  const attachBinding = () => {
    const editor = editorRef.current;
    const doc = docRef.current;
    const provider = providerRef.current;

    if (!editor || !doc || !provider) return;

    const model = editor.getModel();
    if (!model) return;

    bindingRef.current?.destroy();
    bindingRef.current = new MonacoBinding(
      doc.getText("monaco"),
      model,
      new Set([editor]),
      provider.awareness
    );
  };

  useEffect(() => {
    const doc = new Y.Doc();
    const provider = new SocketIOProvider(
      "http://localhost:3000",
      "monaco-room",
      doc,
      { autoConnect: true }
    );

    const awareness = provider.awareness;
    docRef.current = doc;
    providerRef.current = provider;
    setLocalClientId(awareness.clientID);

    const handleStatus = (event) => {
      setStatus(event.status || "connected");
    };

    const syncUsersList = () => {
      const states = awareness.getStates();
      const myId = awareness.clientID;
      const byName = new Map();

      states.forEach((state, clientId) => {
        const cleanName = normalizeUsername(state?.user?.name);
        if (!cleanName || validateUsername(cleanName) !== "") return;

        const fallbackPalette = pickPalette(cleanName);
        const palette = {
          bg: state.user?.palette?.bg || fallbackPalette.bg,
          text: state.user?.palette?.text || fallbackPalette.text,
          border: state.user?.palette?.border || fallbackPalette.border,
        };

        const candidate = {
          clientId,
          name: cleanName,
          palette,
        };

        const existing = byName.get(cleanName);
        if (!existing || clientId === myId) {
          byName.set(cleanName, candidate);
        }
      });

      setUsers(Array.from(byName.values()));
    };

    const cleanupAwarenessOnUnload = () => {
      try {
        removeAwarenessStates(awareness, [awareness.clientID], "unload");
      } catch {
        awareness.setLocalState(null);
      }
    };

    provider.on("status", handleStatus);
    awareness.on("change", syncUsersList);
    window.addEventListener("beforeunload", cleanupAwarenessOnUnload);

    const initialName = normalizeUsername(username);
    if (initialName && validateUsername(initialName) === "") {
      awareness.setLocalStateField("user", {
        name: initialName,
        palette: pickPalette(initialName),
      });
    }

    syncUsersList();
    provider.connect();
    attachBinding();

    return () => {
      window.removeEventListener("beforeunload", cleanupAwarenessOnUnload);
      provider.off("status", handleStatus);
      awareness.off("change", syncUsersList);
      cleanupAwarenessOnUnload();
      bindingRef.current?.destroy();
      bindingRef.current = null;
      provider.destroy();
      doc.destroy();
      docRef.current = null;
      providerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const provider = providerRef.current;
    if (!provider?.awareness) return;

    const cleanName = normalizeUsername(username);
    if (cleanName && validateUsername(cleanName) === "") {
      provider.awareness.setLocalStateField("user", {
        name: cleanName,
        palette: pickPalette(cleanName),
      });
    } else {
      provider.awareness.setLocalStateField("user", null);
    }
  }, [username]);

  const handleNameChange = (e) => {
    const lower = normalizeUsername(e.target.value);
    setHasInteracted(true);
    setNameInput(lower);
    setWarningMsg(getFullWarning(lower));
  };

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    setHasInteracted(true);

    const cleanName = normalizeUsername(nameInput);
    const problem = getFullWarning(cleanName);

    if (problem) {
      setWarningMsg(problem);
      return;
    }

    setWarningMsg("");

    try {
      localStorage.setItem(STORAGE_KEY, cleanName);
    } catch {
      // ignore storage errors
    }

    setUsername(cleanName);
    setNameInput(cleanName);
    setIsEditingName(false);
  };

  const handleMount = (editor) => {
    editorRef.current = editor;
    attachBinding();
  };

  const activeWarning =
    warningMsg || (hasInteracted ? getFullWarning(nameInput) : "");

  return (
    <main className="h-screen w-full bg-gray-950 flex gap-4 p-4">
      <aside className="h-full w-2/5 bg-amber-50 p-4 rounded-lg flex flex-col justify-between overflow-y-auto">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            Collaborative Editor
          </h2>
          <p className="text-sm text-neutral-600 mt-1">
            Room: <code>monaco-room</code>
          </p>
          <p className="text-sm text-neutral-700 mt-2">
            Status: <strong>{status}</strong>
          </p>

          <div className="mt-4 pt-4 border-t border-amber-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-800">
                Connected Users ({users.length})
              </h3>
              {username && !isEditingName && (
                <button
                  type="button"
                  onClick={() => {
                    setWarningMsg("");
                    setHasInteracted(false);
                    setNameInput(username);
                    setIsEditingName(true);
                  }}
                  className="text-xs text-blue-700 hover:underline cursor-pointer"
                >
                  Change Name
                </button>
              )}
            </div>

            {isEditingName ? (
              <form onSubmit={handleJoinSubmit} className="mt-3 space-y-2">
                <label
                  htmlFor="username-input"
                  className="block text-xs font-medium text-neutral-700"
                >
                  Create a unique lowercase username
                </label>
                <div className="flex gap-2">
                  <input
                    id="username-input"
                    type="text"
                    value={nameInput}
                    onChange={handleNameChange}
                    onBlur={() => {
                      if (hasInteracted) {
                        setWarningMsg(getFullWarning(nameInput));
                      }
                    }}
                    placeholder="e.g. murad_dev"
                    maxLength={20}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={`flex-1 px-3 py-1.5 text-sm bg-white border rounded text-neutral-900 focus:outline-none focus:ring-2 ${
                      activeWarning
                        ? "border-red-500 focus:ring-red-400"
                        : "border-neutral-300 focus:ring-amber-500"
                    }`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-sm font-medium bg-neutral-900 text-white rounded hover:bg-neutral-800 cursor-pointer"
                  >
                    Join
                  </button>
                </div>

                {activeWarning && (
                  <div
                    role="alert"
                    className="p-2.5 rounded bg-red-50 border border-red-300 text-xs text-red-700 font-medium"
                  >
                    {activeWarning}
                  </div>
                )}

                <ul className="text-[11px] text-neutral-600 space-y-0.5 pt-1 list-disc list-inside">
                  <li>Lowercase only (auto-converted, no spaces)</li>
                  <li>3–20 characters: a-z, 0-9, dot (.), underscore (_)</li>
                  <li>No leading/trailing . or _ and no .. or __</li>
                  <li>Must be unique among connected users</li>
                </ul>
              </form>
            ) : (
              <p className="text-xs text-neutral-600 mt-1">
                Joined as{" "}
                <span
                  className="inline-block px-2 py-0.5 rounded border font-semibold"
                  style={{
                    backgroundColor: pickPalette(username).bg,
                    color: pickPalette(username).text,
                    borderColor: pickPalette(username).border,
                  }}
                >
                  {username}
                </span>
              </p>
            )}

            <ul className="mt-3 space-y-2">
              {users.length === 0 ? (
                <li className="text-xs text-neutral-500 italic">
                  No users with username yet
                </li>
              ) : (
                users.map((u) => (
                  <li
                    key={u.clientId}
                    className="flex items-center justify-between px-3 py-2 rounded border text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: u.palette.bg,
                      color: u.palette.text,
                      borderColor: u.palette.border,
                    }}
                  >
                    <span className="truncate font-semibold">{u.name}</span>
                    {u.clientId === localClientId && (
                      <span
                        className="ml-2 shrink-0 text-[11px] px-2 py-0.5 rounded border font-medium"
                        style={{
                          backgroundColor: "rgba(255, 255, 255, 0.65)",
                          borderColor: u.palette.border,
                          color: u.palette.text,
                        }}
                      >
                        You
                      </span>
                    )}
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </aside>

      <section className="h-full w-3/4 bg-neutral-800 rounded-lg overflow-hidden">
        <Editor
          height="100%"
          width="100%"
          defaultLanguage="javascript"
          defaultValue="// some comment"
          theme="vs-dark"
          onMount={handleMount}
        />
      </section>
    </main>
  );
};

export default App;