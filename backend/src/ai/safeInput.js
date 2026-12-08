const PRIVATE_FIELDS = new Set([
    "name",
    "fullname",
    "firstname",
    "lastname",
    "personname",
    "employeename",
    "preferredname",
    "displayname",
    "username",
    "email",
    "emailaddress",
    "personalemail",
    "workemail",
    "employeeid",
    "employeeidentifier",
    "employeenumber",
    "staffid",
    "personid",
    "userid",
]);

const REDACTIONS = [
    [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]"],
    [
        /\b(?:employee|staff)\s*(?:id|number|no\.?)\s*[:#=-]?\s*[\w-]+/gi,
        "[REDACTED_EMPLOYEE_ID]",
    ],
    [
        /\b(?:(?:employee|person|user)\s+)?name\s*[:=]\s*[^,\n;]+/gi,
        "[REDACTED_NAME]",
    ],
];

function scrubText(value) {
    return REDACTIONS.reduce(
        (text, [pattern, replacement]) => text.replace(pattern, replacement),
        value
    );
}

function isPrivateField(key) {
    return PRIVATE_FIELDS.has(key.replace(/[^a-z0-9]/gi, "").toLowerCase());
}

function sanitize(value) {
    if (typeof value === "string") return scrubText(value);
    if (Array.isArray(value)) return value.map(sanitize);
    if (!value || typeof value !== "object") return value;

    return Object.fromEntries(
        Object.entries(value)
            .filter(([key]) => !isPrivateField(key))
            .map(([key, item]) => [key, sanitize(item)])
    );
}

export function sanitizeLlmInput(input) {
    return sanitize(input);
}
