import { createServer } from "node:http";
import { handleRequest } from "./lib/routes.js";

const server = createServer(handleRequest);

const port = Number(process.env.PORT ?? 3000);
server.on("error", (error) => {
  console.error("Blog server failed to start:", error);
  process.exitCode = 1;
});
server.listen(port, () => {
  console.log(`Portfolio available at http://localhost:${port}`);
});
