import React from "react";
import Link from "next/link";
import { Printer, Phone, MapPin, Clock, MessageCircle } from "lucide-react";

interface FooterProps {
  shopName?: string;
  address?: string;
  phone?: string;
  whatsappNumber?: string;
  operatingHours?: string;
}

export function Footer({
  shopName = "PrintEase Smart Studio & Digital Press",
  address = "Shop 14, Ground Floor, Tech Plaza, MG Road, Bengaluru",
  phone = "+91 98765 43210",
  whatsappNumber = "919876543210",
  operatingHours = "Mon-Sat: 8:30 AM - 9:30 PM",
}: FooterProps) {
  return (
    <footer className="no-print border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                <Printer className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-slate-900">{shopName}</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-600">
              Digitizing local photo studios, photocopy counters, and print centers with instant WhatsApp ordering, transparent pricing, Razorpay checkout, and zero-wait token pickup.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Quick Links</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li><Link href="/track" className="hover:text-blue-600">Track Order by Token</Link></li>
              <li><Link href="/orders" className="hover:text-blue-600">Customer Order History</Link></li>
              <li><Link href="/shop/printease-studio" className="hover:text-blue-600">PrintEase Studio</Link></li>
              <li><Link href="/shop/abc-studio" className="hover:text-blue-600">ABC Studio (Multi-Shop)</Link></li>
              <li><Link href="/login" className="hover:text-blue-600">Shop Owner / Staff Portal</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Contact & Counter</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>{address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-blue-600" />
                <span>{phone}</span>
              </li>
              <li className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>WhatsApp: +{whatsappNumber}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-violet-600" />
                <span>{operatingHours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} PrintEase Automation Platform. All rights reserved.</p>
          <p>Secured with Private Storage, HMAC Signatures & Official WhatsApp Cloud API</p>
        </div>
      </div>
    </footer>
  );
}
