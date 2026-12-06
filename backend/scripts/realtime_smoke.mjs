import { createRealtimeClient } from "@neon/realtime/client";
import { WebSocket } from "ws";

globalThis.WebSocket = WebSocket;
let input = "";
for await (const chunk of process.stdin) input += chunk;
const { url, query, token, target } = JSON.parse(input);
const client = createRealtimeClient({ url });
const subscription = client.subscribe(query);
let wrote = false;

try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Realtime update timed out")), 30000);
    subscription.onStateChange((state) => {
      if (state.status === "error") { clearTimeout(timer); reject(new Error(state.error.message)); }
    });
    subscription.onUpdate(async (update) => {
      if (update.type === "rows" && !wrote) {
        wrote = true;
        try {
          const response = await fetch(`http://127.0.0.1:8000/api/admin/users/${target}/`, {
            method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ first_name: "Realtime" }),
          });
          if (!response.ok) throw new Error(`Account update returned ${response.status}`);
        } catch (error) { clearTimeout(timer); reject(error); }
      } else if (update.type === "changes" && wrote) {
        clearTimeout(timer); resolve();
      }
    });
  });
  console.log("Neon Function and Realtime update: passed");
} finally {
  subscription.unsubscribe();
  client.close();
}
