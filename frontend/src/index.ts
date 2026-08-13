import { serve } from "bun";
import index from "./index.html";

const server = serve({
  port: Number(process.env.PORT ?? 5173),
  routes: {
    // Client-side routing: every path falls through to the SPA shell.
    "/*": index,
  },
  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`scrawl frontend -> ${server.url}`);
