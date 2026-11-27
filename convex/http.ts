import { httpRouter } from "convex/server";
import { handle } from "./mcp";

const http = httpRouter();
for (const method of ["POST", "GET", "DELETE"] as const) {
  http.route({ pathPrefix: "/mcp/", method, handler: handle });
}
export default http;
