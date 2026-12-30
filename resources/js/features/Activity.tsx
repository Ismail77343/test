import React from "react";
import { useApp, Empty } from "../ui";
export function Activity({ audit = false }) {
    const { notices, audit: logs, go } = useApp();
    const rows = audit ? logs : notices;
    return (
        <div className="stack">
            {!rows.length && <Empty />}
            {rows.map((x) => (
                <article key={x.id}>
                    <strong>
                        {audit ? x.description + " · #" + x.causer_id : x.body}
                    </strong>
                    <small>
                        {x.created_at} · {audit ? x.properties : x.channel}
                    </small>
                </article>
            ))}
        </div>
    );
}
