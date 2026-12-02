import { ApiResponse } from "#utils/apiResponse.js";
import { asyncHandler } from "#utils/asyncHandler.js";
import * as certificates from "./certificates.service.js";

export const verifyHandler = asyncHandler(async (req, res) => {
    const data = await certificates.verifyCertificate(req.validated.params);
    return ApiResponse.ok({ certificate: data }, "Certificate").send(res);
});

export const listMineHandler = asyncHandler(async (req, res) => {
    const items = await certificates.listMyCertificates({
        userId: req.auth.userId,
    });
    return ApiResponse.ok({ certificates: items }, "Certificates").send(res);
});
