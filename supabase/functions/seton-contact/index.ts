import { createSetonHandler } from "../_shared/contact-email.ts";
Deno.serve(createSetonHandler(name => Deno.env.get(name)));
