// Come sono fatte le chiavi dei servizi più comuni: serve a riconoscerle e toglierle.
export const KEY=/\b(sk-ant-[\w-]{20,}|sk-[A-Za-z0-9_-]{32,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[\w]{40,}|AIza[\w-]{35})\b/;
