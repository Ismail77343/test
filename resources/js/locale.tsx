import { Globe } from "lucide-react";
import React from "react";
import en from "./en.json";
export const english = localStorage.getItem("language") === "en";
document.documentElement.dir = english ? "ltr" : "rtl";
document.documentElement.lang = english ? "en" : "ar";
export function t(text: string) {
    return english && text && en[text.trim()]
        ? text.replace(text.trim(), en[text.trim()])
        : text;
}
export function Language() {
    return (
        <button
            className="soft language"
            onClick={() => {
                localStorage.setItem("language", english ? "ar" : "en");
                location.reload();
            }}
        >
            <Globe size={15} />
            {english ? "العربية" : "English"}
        </button>
    );
}
