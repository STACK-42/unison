// POST /api/waitlist: the waitlist is closed. No page posts here any more, and the endpoint
// refuses every request, so nobody can script fake signups into KV. Earlier signups stay
// in the WAITLIST namespace; read them with `npx wrangler kv key list --binding WAITLIST --remote`.

export const onRequestPost: PagesFunction = async ({ request }) => {
  const isJson = (request.headers.get("content-type") ?? "").includes("application/json");
  if (isJson) {
    return Response.json({ ok: false, error: "The waitlist is closed." }, { status: 410 });
  }
  // Old no-JS form posts land on the setup section that replaced the waitlist.
  return Response.redirect(new URL("/#setup", request.url).toString(), 303);
};
