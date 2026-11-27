import { defineApp } from "convex/server";
import auth from "@convex-dev/auth/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";
import authUsername from "@convex-dev/auth/components/username/convex.config.js";

const app = defineApp();
app.use(auth);
app.use(authPassword, { name: "authPassword" });
app.use(authUsername, { name: "authUsername" });
export default app;
