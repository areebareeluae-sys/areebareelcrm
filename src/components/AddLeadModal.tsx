'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { createLeadAction } from '@/app/api/popupleads/route';

const citiesByCountry: Record<string, string[]> = {
  Pakistan: ['Lahore', 'Islamabad', 'Karachi', 'Rawalpindi', 'Faisalabad', 'Multan', 'Sialkot'],
  UAE: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman'],
};

export default function AddLeadModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [selectedCountry, setSelectedCountry] = useState<string>('Pakistan');
  const [tagsList, setTagsList] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');

  const [formData, setFormData] = useState({
    fullname: '',
    phone: '',
    email: '',
    country: 'Pakistan',
    city: 'Lahore',
    address: '',
    project: '',
    propertyValue: '',
    nextFollowupDate: tomorrow,
    refname: '',
    refnumber: '',
    refemail: '',
    refaddress: '',
  });

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleCountryChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const country = e.target.value;
    const defaultCity = citiesByCountry[country]?.[0] || '';
    setSelectedCountry(country);
    setFormData((prev) => ({
      ...prev,
      country,
      city: defaultCity,
    }));
  }

  function handleAddTag() {
    const cleanTag = tagInput.trim();
    if (!cleanTag) return;
    if (!tagsList.includes(cleanTag)) {
      setTagsList((prev) => [...prev, cleanTag]);
    }
    setTagInput('');
  }

  function handleRemoveTag(tagToRemove: string) {
    setTagsList((prev) => prev.filter((t) => t !== tagToRemove));
  }

  function handleTagInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  }

  function resetForm() {
    setSelectedCountry('Pakistan');
    setTagsList([]);
    setTagInput('');
    setError(null);
    setFormData({
      fullname: '',
      phone: '',
      email: '',
      country: 'Pakistan',
      city: 'Lahore',
      address: '',
      project: '',
      propertyValue: '',
      nextFollowupDate: tomorrow,
      refname: '',
      refnumber: '',
      refemail: '',
      refaddress: '',
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const finalTags =
      tagInput.trim() && !tagsList.includes(tagInput.trim())
        ? [...tagsList, tagInput.trim()]
        : tagsList;

    const payload = new FormData();
    payload.append('fullname', formData.fullname);
    payload.append('phone', formData.phone);
    payload.append('email', formData.email);
    payload.append('country', formData.country);
    payload.append('city', formData.city);
    payload.append('address', formData.address);
    payload.append('tags', finalTags.join(', '));
    payload.append('project', formData.project);
    // Same propertyValue ko priceMin aur priceMax dono mein bhej rahe hain
    payload.append('priceMin', formData.propertyValue);
    payload.append('priceMax', formData.propertyValue);
    payload.append('nextFollowupDate', formData.nextFollowupDate);
    payload.append('refname', formData.refname);
    payload.append('refnumber', formData.refnumber);
    payload.append('refemail', formData.refemail);
    payload.append('refaddress', formData.refaddress);

    const result = await createLeadAction(payload);
    setLoading(false);

    if (result.success) {
      resetForm();
      setIsOpen(false);
    } else {
      setError(result.error || 'Something went wrong');
    }
  }

  return (
    <>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg shadow-sm transition inline-flex items-center gap-1.5"
      >
        <Plus className="w-4 h-4" />
        Add New Lead
      </button>

      {/* White Popup Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">Add New Lead</h2>
                <p className="text-xs text-gray-500">
                  Save hone ke baad lead khud-ba-khud aapke follow-up mein assign ho jayegi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 text-sm">
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Full Name *</label>
                  <input
                    type="text"
                    name="fullname"
                    value={formData.fullname}
                    onChange={handleChange}
                    maxLength={50}
                    required
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="Lead Name"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Phone *</label>
                    <input
                      type="text"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      maxLength={20}
                      required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="+923000000000"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Next Follow-up Date *
                    </label>
                    <input
                      type="date"
                      name="nextFollowupDate"
                      value={formData.nextFollowupDate}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    maxLength={30}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="lead@example.com"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Country</label>
                    <select
                      name="country"
                      value={formData.country}
                      onChange={handleCountryChange}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="Pakistan">Pakistan</option>
                      <option value="UAE">UAE</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
                    <select
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      {(citiesByCountry[selectedCountry] || []).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Address</label>
                  <textarea
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    maxLength={200}
                    rows={2}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="Manual address entry..."
                  />
                </div>

                {/* Project Dropdown & Property Value */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Project</label>
                    <select
                      name="project"
                      value={formData.project}
                      onChange={handleChange}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    >
                      <option value="">Keep Existing / Select...</option>
                      <option value="Sentosa business hub">Sentosa business hub</option>
                      <option value="Naseeb homes">Naseeb homes</option>
                      <option value="Other(DHA)">Other(DHA)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Property Value
                    </label>
                    <input
                      type="number"
                      name="propertyValue"
                      value={formData.propertyValue}
                      onChange={handleChange}
                      step="any"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g. 15000000"
                    />
                  </div>
                </div>

                {/* Tag Input UI */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Tags</label>
                  <div className="flex flex-wrap gap-2 mb-2 border border-gray-200 rounded-lg p-2 bg-gray-50 min-h-[42px]">
                    {tagsList.map((tag) => (
                      <span
                        key={tag}
                        className="bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full text-xs font-medium flex items-center gap-1"
                      >
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-blue-900"
                          aria-label={`Remove ${tag}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagInputKeyDown}
                      className="flex-grow border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="e.g. buyer DHA"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="bg-gray-100 text-gray-700 px-3 py-2 rounded-lg hover:bg-gray-200 transition flex items-center gap-1.5 font-medium"
                    >
                      <Plus className="w-4 h-4" /> Add
                    </button>
                  </div>
                </div>

                {/* Reference Information */}
                <div className="pt-2 border-t border-gray-200 font-semibold text-gray-700 text-xs uppercase tracking-wider">
                  Reference Information
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Reference Name
                    </label>
                    <input
                      type="text"
                      name="refname"
                      value={formData.refname}
                      onChange={handleChange}
                      maxLength={30}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="Reference Name"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Reference Number
                    </label>
                    <input
                      type="text"
                      name="refnumber"
                      value={formData.refnumber}
                      onChange={handleChange}
                      maxLength={30}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="Reference Number"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Reference Email
                    </label>
                    <input
                      type="email"
                      name="refemail"
                      value={formData.refemail}
                      onChange={handleChange}
                      maxLength={30}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="Reference Email"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Reference Address
                    </label>
                    <input
                      type="text"
                      name="refaddress"
                      value={formData.refaddress}
                      onChange={handleChange}
                      maxLength={200}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-black focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                      placeholder="Reference Address"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Lead'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setIsOpen(false);
                  }}
                  className="bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg font-medium hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}