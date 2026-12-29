"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const axis = { tick: { fill: "var(--muted)", fontSize: 12 }, tickLine: false, axisLine: false };

export function Trend({ data, label, unit }: { data: { name: string; value: number | null }[]; label: string; unit: string }) {
  const fmt = (v: number) => (unit === "$" ? `$${Number(v.toFixed(2))}` : unit === "%" ? `${Number(v.toFixed(2))}%` : String(v));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 8, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="name" {...axis} padding={{ left: 12, right: 12 }} />
        <YAxis width={48} {...axis} tickFormatter={fmt} />
        <Tooltip
          formatter={(v) => [fmt(Number(v)), label]}
          contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 8 }}
        />
        <Area dataKey="value" stroke="var(--series)" strokeWidth={2} fill="var(--series)" fillOpacity={0.1} dot={{ r: 4, fill: "var(--series)" }} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
