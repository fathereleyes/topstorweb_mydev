// QSD5.338: several PromQL expressions in ONE request. Each expression's series get the label "q" = its key, the
// expressions are joined with "or" (their label sets never collide because q differs), and the answer is split again by q.
// The Service Performance page used to send 19 requests every 5 s; over HTTP/1.1 the browser runs at most 6 at a time per
// host, so they queued behind each other and behind the slower API calls of the same page.
export const batchQuery = (exprs) => Object.entries(exprs)
    .map(([k, q]) => `label_replace(${q}, "q", "${k}", "", "")`)
    .join(' or ');

// one Prometheus answer -> { key: answer-shaped object with only that key's series, q removed }
// a key without series gets an empty result (as its own query would have answered); a failed answer gives {}
export const splitAnswer = (res, keys) => {
    const result = res?.data?.data?.result;
    if (!Array.isArray(result)) return {};
    const by = {};
    keys.forEach((k) => { by[k] = []; });
    result.forEach((r) => {
        const { q, ...metric } = r.metric || {};
        if (by[q]) by[q].push({ ...r, metric });
    });
    const out = {};
    keys.forEach((k) => { out[k] = { data: { status: 'success', data: { resultType: res.data.data.resultType, result: by[k] } } }; });
    return out;
};
