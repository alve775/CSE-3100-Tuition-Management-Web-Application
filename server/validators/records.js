import { z } from "zod";
import { normalizeCertificateCode } from "../models/certificate.js";
import { idParams } from "./fields.js";

export const courseIdParams = idParams("course");

// Matches opaque IDs such as CERT-ABCD-EFGH-JKLM-NPQR. Rejects malformed or injection inputs.
export const certificateCodeParams = z.object({
    code: z
        .string({
            error: () => "Certificate ID is required",
        })
        .transform(normalizeCertificateCode)
        .refine(
            (value) => /^[A-Z0-9]{2,8}(?:-[A-Z0-9]{4}){2,6}$/.test(value),
            "Invalid certificate ID"
        ),
});
