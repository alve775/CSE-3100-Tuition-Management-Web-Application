import { createServer } from "vite";

// Only loaded by server/demo/start.js. Keep the normal web and API configuration out of this demo.
export async function startWebsite(port, apiUrl) {
  const root = import.meta.dirname;
  const web = await createServer({
    root,
    configFile: root + "/vite.config.js",
    envFile: false,
    mode: "demo",
    define: { "import.meta.env.VITE_SERVER_URL": JSON.stringify(apiUrl) },
    server: { host: "localhost", port, strictPort: true },
  });
  await web.listen();
  web.printUrls();
  return web;
}
