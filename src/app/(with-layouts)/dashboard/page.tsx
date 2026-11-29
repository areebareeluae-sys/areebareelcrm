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
} from "lucide-react";

interface CurrencyEarnings {
  advanceReceived: number;
  received: number;
  pendingPayments: number;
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
  monthlySales: {
    PKR: Record<string, number>;
    AED: Record<string, number>;
  };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartCurrency, setChartCurrency] = useState<"PKR" | "AED">("PKR");

  useEffect(() => {
    fetch("/api/dashboard")
      .then((res) => res.json())
      .then((res) => {
        if (res.success) {
          setData(res.data);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50 text-gray-500">
        Loading dashboard...
      </div>
    );
  }

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const currentMonthlyMap = data?.monthlySales?.[chartCurrency] || {};
  const salesValues = months.map((m) => currentMonthlyMap[m] || 0);
  const maxSales = Math.max(...salesValues, 100);

  const pkrEarnings = data?.earnings?.PKR || {
    advanceReceived: 0,
    received: 0,
    pendingPayments: 0,
  };
  const aedEarnings = data?.earnings?.AED || {
    advanceReceived: 0,
    received: 0,
    pendingPayments: 0,
  };

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 md:p-8 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Row: Customers & Properties */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Customers Card */}
          <Link
            href="/customers/list"
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between hover:border-indigo-200 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                <Users className="w-6 h-6" />
              </div>
              <div className="text-right text-xs text-gray-400">
                <span>
                  Buyers: <b>{data?.marketRole?.totalBuyers || 0}</b>
                </span>{" "}
                |{" "}
                <span>
                  Sellers: <b>{data?.marketRole?.totalSellers || 0}</b>
                </span>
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

          {/* Properties Card */}
          <Link
            href="/property/list"
            className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between hover:border-blue-200 transition-all cursor-pointer group"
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

        {/* Middle Row: PKR Earnings & AED Earnings Separate Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* PKR Payments Card */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900">PKR Payments</h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Pakistan (PKR)
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Advance, Received & Pending in Pakistani Rupees without commission and taxes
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
                    PKR {pkrEarnings.advanceReceived.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-gray-600">Received (Paid)</span>
                  </div>
                  <span className="text-sm font-bold text-emerald-600">
                    PKR {pkrEarnings.received.toLocaleString()}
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
                    PKR {pkrEarnings.pendingPayments.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* AED Payments Card */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900">AED Payments</h3>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      UAE (AED)
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Advance, Received & Pending in UAE Dirhams without commission and taxes
                  </p>
                </div>
                <div className="p-2.5 bg-indigo-50 rounded-xl text-indigo-600">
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
                    AED {aedEarnings.advanceReceived.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-gray-600">Received (Paid)</span>
                  </div>
                  <span className="text-sm font-bold text-emerald-600">
                    AED {aedEarnings.received.toLocaleString()}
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
                    AED {aedEarnings.pendingPayments.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Row: Monthly Sales Bar Chart with PKR / AED Toggle */}
      
      </div>
    </div>
  );
}