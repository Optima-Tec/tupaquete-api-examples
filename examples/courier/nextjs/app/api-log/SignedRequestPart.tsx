"use client";

// What the server sent the API for one call: the URL, the three signature headers (the
// signature shortened) and the string it signed — above the request body in a call's detail.

import { CopyButton } from "./ApiPart";
import { type SignedRequest, signedRequestText } from "./signed";
import type { ApiLogStrings } from "./strings";

export function SignedRequestPart({ t, signed }: { t: ApiLogStrings; signed: SignedRequest }) {
    const text = signedRequestText(signed);
    return (
        <div className="part">
            <div className="part-title">{t.apiSigned} <CopyButton t={t} text={text} /></div>
            <pre>{text}</pre>
            <div className="part-title" style={{ marginTop: ".55rem" }}>{t.apiSignedString}</div>
            <pre>{signed.signing_string}</pre>
        </div>
    );
}
