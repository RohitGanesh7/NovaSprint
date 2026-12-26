import React, { useState } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Mail,
  User,
  Loader2,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  UserPlus,
} from "lucide-react";
import { superAdminAPI } from "../../services/api";
import NewCredentialsModal from "../../components/common/NewCredentialsModal";

function FormField({ label, icon: Icon, children, hint }) {
  return (
    <div>
      <label className="block text-xs font-bold uppercase tracking-widest text-slate-500 mb-1.5">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        )}
        {children}
      </div>
      {hint && <p className="text-[11px] text-slate-400 mt-1">{hint}</p>}
    </div>
  );
}

const inputClass =
  "w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600 outline-none transition";

export default function CreateCompany() {
  const [loading, setLoading] = useState(false);
  const [newCredentials, setNewCredentials] = useState(null);

  const [form, setForm] = useState({
    // required
    organization_name: "",
    admin_name: "",
    admin_email: "",
    // extra detail fields
    admin_mobile: "",
    company_phone: "",
    company_address: "",
    city: "",
    state: "",
    country: "",
    industry: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      !form.organization_name.trim() ||
      !form.admin_name.trim() ||
      !form.admin_email.trim()
    ) {
      toast.error("Company name, admin name and admin email are required.");
      return;
    }
    setLoading(true);
    try {
      const { data } = await superAdminAPI.createClient({
        organization_name: form.organization_name.trim(),
        admin_name: form.admin_name.trim(),
        admin_email: form.admin_email.trim(),
      });
      if (data.admin?.temporary_password) {
        toast.success("Company created.");
        setNewCredentials(data.admin);
      } else {
        toast.success("Company created! Admin login credentials have been emailed.");
      }
      setForm({
        organization_name: "",
        admin_name: "",
        admin_email: "",
        admin_mobile: "",
        company_phone: "",
        company_address: "",
        city: "",
        state: "",
        country: "",
        industry: "",
      });
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        (typeof err.response?.data?.detail === "object"
          ? JSON.stringify(err.response?.data?.detail)
          : null) ||
        "Could not create company.";
      toast.error(typeof msg === "string" ? msg : "Could not create company.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-8 max-w-3xl mx-auto">
      <NewCredentialsModal account={newCredentials} onClose={() => setNewCredentials(null)} />
      {/* Header */}
      <div className="relative">
        <div className="relative flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Create Company
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">
              Onboard a new company with a company admin account
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-5">

        {/* Section — Company Details */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-brand-600" />
            <span className="text-sm font-bold text-slate-800">Company Details</span>
          </div>
          <div className="p-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField label="Company Name *" icon={Building2}>
                <input
                  name="organization_name"
                  value={form.organization_name}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Acme Corp"
                  autoComplete="organization"
                  required
                />
              </FormField>
            </div>

            <FormField label="Industry / Sector" icon={Briefcase}>
              <input
                name="industry"
                value={form.industry}
                onChange={handleChange}
                className={inputClass}
                placeholder="e.g. Software, Finance, Healthcare"
              />
            </FormField>

            <FormField label="Company Phone" icon={Phone}>
              <input
                name="company_phone"
                value={form.company_phone}
                onChange={handleChange}
                className={inputClass}
                placeholder="+91 99999 00000"
                type="tel"
              />
            </FormField>
          </div>
        </div>

        {/* Section — Company Address */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-brand-600" />
            <span className="text-sm font-bold text-slate-800">Company Address</span>
          </div>
          <div className="p-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField label="Street Address" icon={MapPin}>
                <input
                  name="company_address"
                  value={form.company_address}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="123 Main Street, Suite 400"
                />
              </FormField>
            </div>

            <FormField label="City" icon={MapPin}>
              <input
                name="city"
                value={form.city}
                onChange={handleChange}
                className={inputClass}
                placeholder="Mumbai"
              />
            </FormField>

            <FormField label="State / Province" icon={MapPin}>
              <input
                name="state"
                value={form.state}
                onChange={handleChange}
                className={inputClass}
                placeholder="Maharashtra"
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField label="Country" icon={Globe}>
                <input
                  name="country"
                  value={form.country}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="India"
                />
              </FormField>
            </div>
          </div>
        </div>

        {/* Section — Company Admin */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <User className="h-4 w-4 text-brand-600" />
            <span className="text-sm font-bold text-slate-800">Company Admin Account</span>
            <span className="ml-auto text-[11px] text-slate-400 font-semibold uppercase tracking-wide">
              Login credentials will be emailed
            </span>
          </div>
          <div className="p-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField label="Admin Full Name *" icon={User}>
                <input
                  name="admin_name"
                  value={form.admin_name}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Jane Smith"
                  autoComplete="name"
                  required
                />
              </FormField>
            </div>

            <FormField label="Admin Email *" icon={Mail} hint="Used as login username">
              <input
                type="email"
                name="admin_email"
                value={form.admin_email}
                onChange={handleChange}
                className={inputClass}
                placeholder="jane@acme.com"
                autoComplete="email"
                required
              />
            </FormField>

            <FormField label="Admin Mobile" icon={Phone}>
              <input
                type="tel"
                name="admin_mobile"
                value={form.admin_mobile}
                onChange={handleChange}
                className={inputClass}
                placeholder="+91 98765 43210"
              />
            </FormField>
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl font-bold text-sm text-white
            bg-brand-600 hover:bg-brand-700 
            disabled:opacity-50 shadow-sm transition-all flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating company…
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Create Company
            </>
          )}
        </button>
      </form>
    </div>
  );
}
