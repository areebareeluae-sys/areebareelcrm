"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Box,
  TrendingUp,
  CheckCircle,
  Clock,
  ShieldCheck,
  Banknote,
  Receipt,
} from "lucide-react";

interface CurrencyEarnings {
  advanceReceived: number;
  received: number;
  pendingPayments: number;
}

interface InvoiceTotals {
  companyCommission: number;
  agentCommission: number;
  govtTax: number;
  discount: number;
  totalAmount: number;
  count: number;
}

interface DashboardData {
  customersCount: number;
  propertiesCount: number;
  propertyStatus: Record<string, number>;
  marketRole: {
    totalSellers: number;
    totalBuyers: number;
  };
  earnings: {
    PKR: CurrencyEarnings;
    AED: CurrencyEarnings;
  };
  invoiceTotals: {
    PKR: InvoiceTotals;
    AED: InvoiceTotals;
  };
  monthlySales: {
    PKR: Record<string, number>;
    AED: Record<string, number>;
  };
}

const emptyEarnings: CurrencyEarnings = {
  advanceReceived: 0,
  received: 0,
  pendingPayments: 0,
};

const emptyInvoices: InvoiceTotals = {
  companyCommission: 0,
  agentCommission: 0,
  govtTax: 0,
  discount: 0,
  totalAmount: 0,
  count: 0,
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [invoiceCurrency, setInvoiceCurrency] = useState<"PKR" | "AED">("PKR");

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setData(res.data);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500">
        Loading dashboard...
      </div>
    );
  }

  const pkrEarnings = data?.earnings?.PKR || emptyEarnings;
  const aedEarnings = data?.earnings?.AED || emptyEarnings;
  const activeInv = data?.invoiceTotals?.[invoiceCurrency] || emptyInvoices;

  const renderPaymentCard = (
    title: string,
    badge: string,
    currency: "PKR" | "AED",
    earnings: CurrencyEarnings
  ) => (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-gray-900">{title}</h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {badge}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Advance from PO • Pending (No invoice = closed − adv, Active = closed + charges) • Paid = Received
            </p>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-600">
            <Banknote className="w-5 h-5" />
          </div>
        </div>

        <div className="space-y-3 my-4">
          <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-600">Advance Received</span>
            </div>
            <span className="text-sm font-bold text-gray-900">
              {currency} {Number(earnings.advanceReceived ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                <Clock className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-600">Pending Payments</span>
            </div>
            <span className="text-sm font-bold text-amber-600">
              {currency} {Number(earnings.pendingPayments ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                <CheckCircle className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-600">Total Received (Paid)</span>
            </div>
            <span className="text-sm font-bold text-emerald-600">
             {currency}{" "}
{(
  Number(earnings.received ?? 0) + Number(earnings.advanceReceived ?? 0)
).toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 md:p-8 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Row: Customers & Properties */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            href="/customers/list"
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between hover:border-indigo-200 transition-all group"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-right text-xs text-gray-400">
                <span>Buyers: <b>{data?.marketRole?.totalBuyers || 0}</b></span> |{" "}
                <span>Sellers: <b>{data?.marketRole?.totalSellers || 0}</b></span>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-500 group-hover:text-indigo-600 transition-colors">
                Total Customers →
              </p>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-3xl font-bold text-gray-900">
                  {data?.customersCount?.toLocaleString() || "0"}
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-600">
                  <TrendingUp className="w-3.5 h-3.5" /> Active
                </span>
              </div>
            </div>
          </Link>

          <Link
            href="/property/list"
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between hover:border-blue-200 transition-all group"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 bg-blue-50 rounded-xl text-blue-600 group-hover:bg-blue-100 transition-colors">
                <Box className="w-6 h-6" />
              </div>
              <div className="text-xs text-gray-400 flex flex-wrap gap-1.5 justify-end">
                {Object.entries(data?.propertyStatus || {}).map(([st, count]) => (
                  <span key={st} className="bg-gray-100 px-2 py-0.5 rounded text-gray-600">
                    {st}: <b>{count}</b>
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-500 group-hover:text-blue-600 transition-colors">
                Total Properties →
              </p>
              <div className="flex items-baseline justify-between mt-1">
                <h3 className="text-3xl font-bold text-gray-900">
                  {data?.propertiesCount?.toLocaleString() || "0"}
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-600">
                  Listed
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Middle Row: PKR & AED Payments */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {renderPaymentCard("PKR Payments", "Pakistan (PKR)", "PKR", pkrEarnings)}
          {renderPaymentCard("AED Payments", "UAE (AED)", "AED", aedEarnings)}
        </div>

        {/* Bottom Row: CRM Invoice Breakdown */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  CRM Invoice Totals ({activeInv.count} invoices)
                </h3>
                <p className="text-xs text-gray-400">
                  Total Company Commission, Agent Commission, Govt Tax, Discount & Closed Price + Charges
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl bg-gray-100 p-1 text-xs font-semibold">
              {(["PKR", "AED"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setInvoiceCurrency(curr)}
                  className={`px-3.5 py-1.5 rounded-lg transition ${
                    invoiceCurrency === curr
                      ? "bg-white text-indigo-600 shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-xs text-gray-500">Company Commission</p>
              <p className="text-base font-bold text-gray-900 mt-1">
                {invoiceCurrency} {Number(activeInv.companyCommission ?? 0).toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-xs text-gray-500">Agent Commission</p>
              <p className="text-base font-bold text-indigo-600 mt-1">
                {invoiceCurrency} {Number(activeInv.agentCommission ?? 0).toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-xs text-gray-500">Govt Tax</p>
              <p className="text-base font-bold text-amber-600 mt-1">
                {invoiceCurrency} {Number(activeInv.govtTax ?? 0).toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
              <p className="text-xs text-gray-500">Discount</p>
              <p className="text-base font-bold text-rose-600 mt-1">
                {invoiceCurrency} {Number(activeInv.discount ?? 0).toLocaleString()}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
              <p className="text-xs text-emerald-700 font-medium">Total Amount</p>
              <p className="text-base font-bold text-emerald-800 mt-1">
                {invoiceCurrency} {Number(activeInv.totalAmount ?? 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}