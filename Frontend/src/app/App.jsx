import { useEffect, useRef, useState } from "react";
import { Editor } from "@monaco-editor/react";
import { MonacoBinding } from "y-monaco";
import * as Y from "yjs";
import { SocketIOProvider } from "y-socket.io";

const App = () => {
  const editorRef = useRef(null);
  const bindingRef = useRef(null);
  const docRef = useRef(null);
  const providerRef = useRef(null);

  const [status, setStatus] = useState("disconnected");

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

    docRef.current = doc;
    providerRef.current = provider;

    const handleStatus = (event) => {
      setStatus(event.status || "connected");
    };

    provider.on("status", handleStatus);
    provider.connect();
    attachBinding();

    return () => {
      provider.off("status", handleStatus);
      bindingRef.current?.destroy();
      bindingRef.current = null;
      provider.destroy();
      doc.destroy();
      docRef.current = null;
      providerRef.current = null;
    };
  }, []);

  const handleMount = (editor) => {
    editorRef.current = editor;
    attachBinding();
  };

  return (
    <main className="h-screen w-full bg-gray-950 flex gap-4 p-4">
      <aside className="h-full w-2/5 bg-amber-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold text-neutral-900">
          Collaborative Editor
        </h2>
        <p className="text-sm text-neutral-600 mt-1">
          Room: <code>monaco-room</code>
        </p>
        <p className="text-sm text-neutral-700 mt-2">
          Status: <strong>{status}</strong>
        </p>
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