import { z } from "zod";
import { CERTIFICATE_CODE_PATTERN } from "./certificates.constants.js";

export const codeParams = z.object({
    code: z.string().regex(CERTIFICATE_CODE_PATTERN),
});
export const emptyQuery = z.object({});
