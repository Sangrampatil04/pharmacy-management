import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import { useToast } from '../App';
import { Search, Plus, Edit2, Package, X, Trash2 } from 'lucide-react';
import Fuse from 'fuse.js';

export default function Inventory() {
  const [medicines, setMedicines] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editMed, setEditMed] = useState(null);
  const [showBatch, setShowBatch] = useState(null);
  const [batchModal, setBatchModal] = useState(null);
  const showToast = useToast();

  const load = useCallback(() => {
    setLoading(true);
    api.getMedicines().then(setMedicines).catch(() => showToast('Failed to load', 'error')).finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => { load(); }, [load]);

  const fuse = useMemo(() => new Fuse(medicines, {
    keys: ['brand_name', 'generic_name', 'company_name', 'drug_group'],
    threshold: 0.3,
  }), [medicines]);

  const filteredMedicines = useMemo(() => {
    if (!search.trim()) return medicines;
    return fuse.search(search).map(r => r.item);
  }, [search, medicines, fuse]);

  const handleDeleteMedicine = async (id) => {
    if (!window.confirm('Are you sure you want to delete this medicine? This will also delete all its batches.')) return;
    try {
      await api.deleteMedicine(id);
      load();
      showToast('Medicine deleted');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-left">
          <div className="search-box">
            <Search />
            <input className="form-input" placeholder="Search medicines..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="toolbar-right">
          <button className="btn btn-primary" onClick={() => { setEditMed(null); setShowAdd(true); }}><Plus size={15}/> Add Medicine</button>
        </div>
      </div>

      <div className="glass-card">
        {loading ? <p className="text-muted text-center">Loading...</p> : filteredMedicines.length === 0 ? (
          <div className="empty-state"><Package size={40}/><p>No medicines found. Add your first medicine.</p></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Brand Name</th>
                <th>Company</th>
                <th>Group</th>
                <th>Unit</th>
                <th>GST%</th>
                <th className="text-right">Stock</th>
                <th>Nearest Expiry</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMedicines.map(m => {
                const lowStock = m.total_stock <= 10;
                const nearExpiry = m.nearest_expiry && new Date(m.nearest_expiry) < new Date(Date.now() + 90*24*60*60*1000);
                return (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 500 }}>
                      {m.brand_name}
                      {m.is_h1 === 1 && <span className="badge badge-red" style={{ marginLeft: 8, fontSize: 10 }}>H1</span>}
                    </td>
                    <td className="text-secondary">{m.company_name}</td>
                    <td className="text-secondary">{m.drug_group}</td>
                    <td>{m.unit_category}</td>
                    <td>{m.gst_percent}%</td>
                    <td className="text-right">
                      <span className={`badge ${lowStock ? 'badge-red' : 'badge-green'}`}>{m.total_stock}</span>
                    </td>
                    <td>
                      {m.nearest_expiry ? <span className={`badge ${nearExpiry ? 'badge-yellow' : 'badge-blue'}`}>{m.nearest_expiry}</span> : '-'}
                    </td>
                    <td>
                      <div className="flex gap-2">
                        <button className="btn btn-secondary btn-sm" onClick={() => { setEditMed(m); setShowAdd(true); }}><Edit2 size={13}/></button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteMedicine(m.id)}><Trash2 size={13}/></button>
                        <button className="btn btn-primary btn-sm" onClick={() => { setShowBatch(m); setBatchModal({ medicine_id: m.id }); }}>Batches</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && <MedicineModal medicine={editMed} onClose={() => setShowAdd(false)} onSave={() => { setShowAdd(false); load(); showToast('Medicine saved'); }} />}
      {showBatch && <BatchPanel medicine={showBatch} onClose={() => setShowBatch(null)} onUpdate={load} />}
    </div>
  );
}

function MedicineModal({ medicine, onClose, onSave }) {
  const [form, setForm] = useState(medicine || { brand_name: '', generic_name: '', company_name: '', drug_group: '', unit_category: 'Tablet', hsn_code: '', gst_percent: 12, schedule: '', is_h1: 0 });
  const [saving, setSaving] = useState(false);
  const showToast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.brand_name.trim()) return showToast('Brand name required', 'error');
    setSaving(true);
    try {
      if (medicine?.id) await api.updateMedicine(medicine.id, form);
      else await api.createMedicine(form);
      onSave();
    } catch (err) { showToast(err.message, 'error'); }
    setSaving(false);
  };

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{medicine ? 'Edit Medicine' : 'Add Medicine'}</h2>
          <button className="modal-close" onClick={onClose}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Brand Name *</label>
                <input className="form-input" value={form.brand_name} onChange={e => set('brand_name', e.target.value)} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Generic Name</label>
                <input className="form-input" value={form.generic_name} onChange={e => set('generic_name', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Company</label>
                <input className="form-input" value={form.company_name} onChange={e => set('company_name', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Drug Group</label>
                <input className="form-input" value={form.drug_group} onChange={e => set('drug_group', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Unit Category</label>
                <select className="form-select" value={form.unit_category} onChange={e => set('unit_category', e.target.value)}>
                  {['Tablet','Capsule','Syrup','Injection','Cream','Ointment','Drops','Powder','Inhaler','Gel','Lotion','Spray','Suppository','Strip','Bottle','Tube','Sachet','Other'].map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">GST %</label>
                <select className="form-select" value={form.gst_percent} onChange={e => set('gst_percent', Number(e.target.value))}>
                  {[0, 5, 12, 18, 28].map(g => <option key={g} value={g}>{g}%</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">HSN Code</label>
                <input className="form-input" value={form.hsn_code} onChange={e => set('hsn_code', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Schedule</label>
                <input className="form-input" value={form.schedule} onChange={e => set('schedule', e.target.value)} placeholder="e.g. H, H1, X" />
              </div>
            </div>
            <div className="form-group" style={{ marginTop: 10 }}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_h1 === 1} onChange={e => set('is_h1', e.target.checked ? 1 : 0)} />
                <span className="form-label" style={{ marginBottom: 0 }}>Schedule H1 Drug (Requires H1 Register Details)</span>
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BatchPanel({ medicine, onClose, onUpdate }) {
  const [batches, setBatches] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editBatch, setEditBatch] = useState(null);
  const showToast = useToast();

  const loadBatches = () => {
    api.getBatches({ medicine_id: medicine.id }).then(setBatches).catch(() => {});
  };

  useEffect(loadBatches, [medicine.id]);

  const handleDeleteBatch = async (id) => {
    if (!window.confirm('Are you sure you want to delete this batch?')) return;
    try {
      await api.deleteBatch(id);
      loadBatches();
      onUpdate();
      showToast('Batch deleted');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal-wide" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Batches - {medicine.brand_name}</h2>
          <button className="modal-close" onClick={onClose}><X size={18}/></button>
        </div>
        <div className="modal-body">
          <div className="flex justify-between items-center mb-4">
            <span className="text-secondary" style={{ fontSize: 13 }}>{batches.length} batch(es)</span>
            <button className="btn btn-primary btn-sm" onClick={() => { setEditBatch(null); setShowForm(true); }}><Plus size={13}/> Add Batch</button>
          </div>
          {batches.length === 0 ? (
            <p className="text-muted text-center" style={{ padding: 24 }}>No batches. Add a batch to track stock.</p>
          ) : (
            <table className="data-table">
              <thead><tr><th>Batch #</th><th>MFG</th><th>Expiry</th><th>Purchase</th><th>Selling</th><th>MRP</th><th className="text-right">Qty</th><th>Actions</th></tr></thead>
              <tbody>
                {batches.map(b => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 500 }}>{b.batch_number}</td>
                    <td>{b.mfg_date || '-'}</td>
                    <td><span className={`badge ${new Date(b.expiry_date) < new Date() ? 'badge-red' : 'badge-blue'}`}>{b.expiry_date}</span></td>
                    <td>₹{b.purchase_rate}</td>
                    <td>₹{b.selling_rate}</td>
                    <td>₹{b.mrp}</td>
                    <td className="text-right"><span className={`badge ${b.quantity <= 10 ? 'badge-red' : 'badge-green'}`}>{b.quantity}</span></td>
                    <td>
                      <div className="flex gap-2">
                        <button className="btn btn-secondary btn-sm" onClick={() => { setEditBatch(b); setShowForm(true); }}><Edit2 size={13}/></button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteBatch(b.id)}><Trash2 size={13}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {showForm && (
          <BatchForm 
            batch={editBatch} 
            medicineId={medicine.id} 
            onClose={() => setShowForm(false)} 
            onSave={() => { setShowForm(false); loadBatches(); onUpdate(); showToast('Batch saved'); }}
          />
        )}
      </div>
    </div>
  );
}

function BatchForm({ batch, medicineId, onClose, onSave }) {
  const [form, setForm] = useState(batch || { batch_number: '', mfg_date: '', expiry_date: '', purchase_rate: '', selling_rate: '', mrp: '', quantity: '' });
  const [saving, setSaving] = useState(false);
  const showToast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.batch_number || !form.expiry_date) return showToast('Batch # and expiry required', 'error');
    setSaving(true);
    try {
      if (batch?.id) await api.updateBatch(batch.id, form);
      else await api.createBatch({ ...form, medicine_id: medicineId });
      onSave();
    } catch (err) { showToast(err.message, 'error'); }
    setSaving(false);
  };

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div style={{ borderTop: '1px solid rgba(0,0,0,0.06)', padding: '16px 24px' }}>
      <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>{batch ? 'Edit Batch' : 'New Batch'}</h3>
      <form onSubmit={handleSubmit}>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Batch Number *</label><input className="form-input" value={form.batch_number} onChange={e => set('batch_number', e.target.value)} /></div>
          <div className="form-group"><label className="form-label">MFG Date</label><input type="date" className="form-input" value={form.mfg_date} onChange={e => set('mfg_date', e.target.value)} /></div>
          <div className="form-group"><label className="form-label">Expiry Date *</label><input type="date" className="form-input" value={form.expiry_date} onChange={e => set('expiry_date', e.target.value)} /></div>
        </div>
        <div className="form-row">
          <div className="form-group"><label className="form-label">Purchase Rate (₹)</label><input type="number" step="0.01" className="form-input" value={form.purchase_rate} onChange={e => set('purchase_rate', Number(e.target.value))} /></div>
          <div className="form-group"><label className="form-label">Selling Rate (₹)</label><input type="number" step="0.01" className="form-input" value={form.selling_rate} onChange={e => set('selling_rate', Number(e.target.value))} /></div>
          <div className="form-group"><label className="form-label">MRP (₹)</label><input type="number" step="0.01" className="form-input" value={form.mrp} onChange={e => set('mrp', Number(e.target.value))} /></div>
          <div className="form-group"><label className="form-label">Quantity</label><input type="number" className="form-input" value={form.quantity} onChange={e => set('quantity', parseInt(e.target.value) || 0)} /></div>
        </div>
        <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving...' : 'Save Batch'}</button>
        </div>
      </form>
    </div>
  );
}
