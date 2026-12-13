const container = document.querySelector<HTMLDivElement>("#app");

if (container) {
  container.innerHTML = `
    <div class="card">
      <h1>Desktop Interaction Layer</h1>
      <p>前端已运行 · Vite 5 + TypeScript 5</p>
      <p class="hint">等待 Rust 侧事件…</p>
    </div>
  `;
}

// 预留：Rust 侧通过 app.emit 广播事件后，在前端启用监听
// import { listen } from "@tauri-apps/api/event";
//
// listen<string>("frontend-ready", (event) => {
//   console.log("event from rust:", event.payload);
// });