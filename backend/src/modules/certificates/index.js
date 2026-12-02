/** Public surface of the certificates module (FS-43): other modules import only from here. */
export { createCertificatesRouter } from "./certificates.routes.js";
export { issueCertificate } from "./certificates.service.js";
