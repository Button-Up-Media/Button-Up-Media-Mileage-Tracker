// One wrapper for every JSON API route: same-site check, signed-in (and admin) check, friendly errors.
import { fail, readJson, rejectCrossSite } from "./http.js";
import { apiUser } from "./session.js";
import { UserError } from "./trips.js";

export function route(fn, { admin = false, maxBytes } = {}) {
  return async (req, ctx) => {
    const bad = rejectCrossSite(req);
    if (bad) return bad;
    const [user, err] = await apiUser({ admin });
    if (err) return err;
    let body;
    try {
      body = await readJson(req, maxBytes);
    } catch {
      return fail("Bad request");
    }
    try {
      return await fn({ req, user, body, params: ctx?.params ? await ctx.params : {} });
    } catch (e) {
      if (e instanceof UserError) return fail(e.message);
      console.error(e);
      return fail("Something went wrong. Try again.", 500);
    }
  };
}
