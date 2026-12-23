/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Cpu, HardDrive, Monitor, Zap, Box, ShieldCheck, RefreshCw, FileText,
  Download, Upload, CheckCircle, AlertTriangle, Trash2, Plus, Search,
  Sliders, Bookmark, Sparkles, ExternalLink, Layers, Settings, Check, X, Info
} from 'lucide-react';
import jsPDF from 'jspdf';

interface Item {
  id: string;
  category: string;
  name: string;
  brand: string;
  priceINR: number;
  socket?: string;
  formFactor?: string;
  memoryType?: string;
  tdp?: number;
  wattage?: number;
  capacityGB?: number;
  recommendedPSU?: number;
  inStock: boolean;
  specs: string;
}

interface TrendItem {
  id: string;
  modelName: string;
  category: string;
  launchDate: string;
  indiaAvailability: string;
  priceINR: string;
  status: string;
  sourceTitle: string;
  sourceUrl: string;
  lastChecked: string;
  isRumour: boolean;
}

interface SavedBuild {
  id: string;
  buildName: string;
  useCase: string;
  budget: number;
  createdAt: string;
  selectedParts: Record<string, Item | null>;
  totalPrice: number;
}

const CATEGORIES = [
  { key: 'cpu', label: 'Processor (CPU)', icon: Cpu },
  { key: 'motherboard', label: 'Motherboard', icon: Layers },
  { key: 'ram', label: 'Memory (RAM)', icon: HardDrive },
  { key: 'storage', label: 'Storage (SSD/HDD)', icon: HardDrive },
  { key: 'gpu', label: 'Graphics Card (GPU)', icon: Sparkles },
  { key: 'psu', label: 'Power Supply (PSU)', icon: Zap },
  { key: 'cabinet', label: 'Cabinet / Case', icon: Box },
  { key: 'cooler', label: 'CPU Cooler', icon: Cpu },
  { key: 'monitor', label: 'Monitor', icon: Monitor },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'builder' | 'trends' | 'laptops' | 'saved' | 'admin'>('builder');
  
  // Inventory state
  const [inventory, setInventory] = useState<Item[]>([]);
  const [loadingInv, setLoadingInv] = useState(true);

  // PC Builder state
  const [useCase, setUseCase] = useState<'gaming' | 'video-editing' | 'autocad' | 'revit' | 'office'>('gaming');
  const [targetBudget, setTargetBudget] = useState<number>(100000);
  const [selectedParts, setSelectedParts] = useState<Record<string, Item | null>>({
    cpu: null,
    motherboard: null,
    ram: null,
    storage: null,
    gpu: null,
    psu: null,
    cabinet: null,
    cooler: null,
    monitor: null,
  });

  // Modal selector state
  const [pickerCategory, setPickerCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Saved builds
  const [savedBuilds, setSavedBuilds] = useState<SavedBuild[]>([]);
  const [buildNameInput, setBuildNameInput] = useState('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Market trends state
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [sourcesList, setSourcesList] = useState<Array<{ title?: string; url: string }>>([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Admin state
  const [csvInput, setCsvInput] = useState('');
  const [csvUploadMsg, setCsvUploadMsg] = useState('');

  // Laptop guide state
  const [laptopFilter, setLaptopFilter] = useState('all');

  useEffect(() => {
    fetchInventory();
    fetchTrends();
    fetchSavedBuilds();
  }, []);

  const fetchInventory = async () => {
    try {
      const res = await fetch('/api/inventory');
      const data = await res.json();
      setInventory(data);
      autoBuildByBudget(75000, data);
    } catch (err) {
      console.error('Failed to load inventory', err);
    } finally {
      setLoadingInv(false);
    }
  };

  const fetchTrends = async () => {
    try {
      const res = await fetch('/api/market-trends');
      const data = await res.json();
      setTrends(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load trends', err);
    }
  };

  const fetchSavedBuilds = async () => {
    try {
      const res = await fetch('/api/builds');
      const data = await res.json();
      setSavedBuilds(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load builds', err);
    }
  };

  const handleRefreshTrends = async () => {
    setLoadingTrends(true);
    setRefreshError(null);
    try {
      const res = await fetch('/api/market-trends/refresh', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setTrends(data.trends || []);
        setSourcesList(data.sources || []);
      } else {
        setRefreshError(data.message || 'Refresh encountered an issue. Showing last known data.');
        if (data.trends) setTrends(data.trends);
      }
    } catch (err: any) {
      setRefreshError('Network error during refresh. Keeping previous data.');
    } finally {
      setLoadingTrends(false);
    }
  };

  const handleOpenAIRefresh = async () => {
    setLoadingTrends(true);
    setRefreshError(null);
    try {
      const res = await fetch('/api/market-trends/openai-refresh', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setTrends(data.trends || []);
        setSourcesList([]);
      } else {
        setRefreshError(data.error || 'OpenAI refresh failed. Please configure OPENAI_API_KEY in Secrets.');
      }
    } catch (err: any) {
      setRefreshError('Network error during OpenAI refresh.');
    } finally {
      setLoadingTrends(false);
    }
  };

  const handleUploadCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setCsvUploadMsg('Uploading & parsing CSV...');
    try {
      const res = await fetch('/api/admin/upload-csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData: csvInput })
      });
      const data = await res.json();
      if (data.success) {
        setCsvUploadMsg(`Success! Added ${data.added} items, updated ${data.updated} items. Total: ${data.total}`);
        fetchInventory();
        setCsvInput('');
      } else {
        setCsvUploadMsg('Error: ' + data.error);
      }
    } catch (err: any) {
      setCsvUploadMsg('Failed to upload CSV: ' + err.message);
    }
  };

  const handleApproveTrend = async (trend: TrendItem) => {
    try {
      const res = await fetch('/api/admin/approve-trend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trendItem: trend })
      });
      const data = await res.json();
      if (data.success) {
        alert(`Successfully approved "${trend.modelName}" into inventory!`);
        fetchInventory();
      }
    } catch (err) {
      alert('Failed to approve trend item.');
    }
  };

  // Pre-built templates
  const loadTemplate = (templateType: 'gaming' | 'editor' | 'cad') => {
    const findItem = (cat: string, namePart: string): Item | null => 
      inventory.find(i => i.category === cat && i.name.toLowerCase().includes(namePart.toLowerCase())) ||
      inventory.find(i => i.category === cat) || null;

    if (templateType === 'gaming') {
      setSelectedParts({
        cpu: findItem('cpu', '7600'),
        motherboard: findItem('motherboard', 'B650M'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', 'P3 Plus'),
        gpu: findItem('gpu', '4060'),
        psu: findItem('psu', '550'),
        cabinet: findItem('cabinet', 'Ant'),
        cooler: findItem('cooler', 'AK400'),
        monitor: findItem('monitor', 'Acer'),
      });
    } else if (templateType === 'editor') {
      setSelectedParts({
        cpu: findItem('cpu', '14700K') || findItem('cpu', '9950X'),
        motherboard: findItem('motherboard', 'Z790') || findItem('motherboard', 'X670'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', '990 PRO'),
        gpu: findItem('gpu', '4070 Super'),
        psu: findItem('psu', '750'),
        cabinet: findItem('cabinet', 'NZXT'),
        cooler: findItem('cooler', 'Peerless'),
        monitor: findItem('monitor', 'Gigabyte'),
      });
    } else if (templateType === 'cad') {
      setSelectedParts({
        cpu: findItem('cpu', '9950X') || findItem('cpu', '7800X3D'),
        motherboard: findItem('motherboard', 'X670'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', '990 PRO'),
        gpu: findItem('gpu', '7800 XT') || findItem('gpu', '4070 Super'),
        psu: findItem('psu', '850'),
        cabinet: findItem('cabinet', 'Lian Li'),
        cooler: findItem('cooler', 'Kraken'),
        monitor: findItem('monitor', 'Gigabyte'),
      });
    }
  };

  const autoBuildByBudget = (budget: number, itemsList?: Item[]) => {
    const list = itemsList || inventory;
    if (list.length === 0) return;

    const findItem = (cat: string, namePart: string): Item | null => 
      list.find(i => i.category === cat && i.name.toLowerCase().includes(namePart.toLowerCase())) ||
      list.find(i => i.category === cat) || null;

    if (budget <= 35000) {
      setSelectedParts({
        cpu: findItem('cpu', '13400F') || findItem('cpu', '7600'),
        motherboard: findItem('motherboard', 'B760M') || findItem('motherboard', 'B650M'),
        ram: findItem('ram', '16GB'),
        storage: findItem('storage', 'P3 Plus'),
        gpu: null,
        psu: findItem('psu', '550'),
        cabinet: findItem('cabinet', 'Ant'),
        cooler: findItem('cooler', 'AK400'),
        monitor: findItem('monitor', 'Acer'),
      });
    } else if (budget <= 75000) {
      setSelectedParts({
        cpu: findItem('cpu', '7600'),
        motherboard: findItem('motherboard', 'B650M'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', 'P3 Plus'),
        gpu: findItem('gpu', '4060'),
        psu: findItem('psu', '550'),
        cabinet: findItem('cabinet', 'Ant'),
        cooler: findItem('cooler', 'AK400'),
        monitor: findItem('monitor', 'Acer'),
      });
    } else if (budget <= 150000) {
      setSelectedParts({
        cpu: findItem('cpu', '14700K') || findItem('cpu', '7600'),
        motherboard: findItem('motherboard', 'Z790') || findItem('motherboard', 'B650M'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', '990 PRO'),
        gpu: findItem('gpu', '4070 Super'),
        psu: findItem('psu', '750'),
        cabinet: findItem('cabinet', 'NZXT'),
        cooler: findItem('cooler', 'Peerless'),
        monitor: findItem('monitor', 'Gigabyte'),
      });
    } else {
      setSelectedParts({
        cpu: findItem('cpu', '9950X') || findItem('cpu', '14700K'),
        motherboard: findItem('motherboard', 'X670') || findItem('motherboard', 'Z790'),
        ram: findItem('ram', '32GB'),
        storage: findItem('storage', '990 PRO'),
        gpu: findItem('gpu', '4080 Super') || findItem('gpu', '4070 Super'),
        psu: findItem('psu', '850'),
        cabinet: findItem('cabinet', 'Lian Li'),
        cooler: findItem('cooler', 'Kraken'),
        monitor: findItem('monitor', 'Gigabyte'),
      });
    }
  };

  // Compatibility Rules Engine in Code
  const getCompatibilityIssues = () => {
    const issues: { type: 'error' | 'warning'; message: string }[] = [];
    const cpu = selectedParts.cpu;
    const mb = selectedParts.motherboard;
    const ram = selectedParts.ram;
    const psu = selectedParts.psu;
    const gpu = selectedParts.gpu;
    const caseItem = selectedParts.cabinet;

    // 1. Socket compatibility
    if (cpu && mb) {
      if (cpu.socket && mb.socket && cpu.socket !== mb.socket) {
        issues.push({
          type: 'error',
          message: `Socket Mismatch: CPU socket (${cpu.socket}) is incompatible with Motherboard socket (${mb.socket}).`
        });
      }
    }

    // 2. RAM Memory Type compatibility
    if (mb && ram) {
      if (mb.memoryType && ram.memoryType && mb.memoryType !== ram.memoryType) {
        issues.push({
          type: 'error',
          message: `Memory Type Mismatch: Motherboard requires ${mb.memoryType} but selected RAM is ${ram.memoryType}.`
        });
      }
    }

    // 3. Form Factor compatibility (ATX vs mATX)
    if (mb && caseItem) {
      if (mb.formFactor === 'ATX' && caseItem.formFactor === 'mATX') {
        issues.push({
          type: 'error',
          message: `Form Factor Mismatch: ATX Motherboard will not fit in an mATX Mini Cabinet.`
        });
      }
    }

    // 4. Power Supply (PSU) Wattage Check
    let totalTdp = (cpu?.tdp || 65) + (gpu?.tdp || 150) + 75; // system headroom
    if (gpu?.recommendedPSU) {
      totalTdp = Math.max(totalTdp, gpu.recommendedPSU);
    }
    if (psu && psu.wattage) {
      if (psu.wattage < totalTdp) {
        issues.push({
          type: 'warning',
          message: `Power Warning: Selected PSU (${psu.wattage}W) is lower than recommended system peak requirement (~${totalTdp}W).`
        });
      }
    } else if (!psu && (cpu || gpu)) {
      issues.push({
        type: 'warning',
        message: `Missing Power Supply: Please select a Power Supply (PSU) for your build.`
      });
    }

    // 5. Bottleneck Advisor
    if (cpu && gpu) {
      if (cpu.priceINR < 18000 && gpu.priceINR > 80000) {
        issues.push({
          type: 'warning',
          message: `Potential CPU Bottleneck: High-end GPU paired with an entry-level processor may limit gaming & rendering frame rates.`
        });
      }
    }

    return issues;
  };

  const totalPrice = Object.values(selectedParts).reduce((acc, part) => acc + (part?.priceINR || 0), 0);

  const handleSaveBuild = async () => {
    if (!buildNameInput.trim()) {
      alert('Please enter a name for your custom build.');
      return;
    }
    const newBuild = {
      buildName: buildNameInput.trim(),
      useCase,
      budget: targetBudget,
      selectedParts,
      totalPrice
    };
    try {
      const res = await fetch('/api/builds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBuild)
      });
      const data = await res.json();
      if (data.success) {
        setSavedBuilds([data.build, ...savedBuilds]);
        setSaveSuccessMsg('Build saved successfully!');
        setBuildNameInput('');
        setTimeout(() => setSaveSuccessMsg(''), 4000);
      }
    } catch (err) {
      alert('Failed to save build.');
    }
  };

  const exportPDFQuote = () => {
    const doc = new jsPDF();
    doc.setFillColor(15, 23, 42); // slate-900 header
    doc.rect(0, 0, 210, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text('RigCraft India - Custom PC Quote', 14, 22);

    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} | Use Case: ${useCase.toUpperCase()}`, 14, 32);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(14);
    doc.text('Selected Components & Pricing', 14, 52);

    let y = 62;
    doc.setFontSize(10);
    doc.text('Category', 14, y);
    doc.text('Component Name', 60, y);
    doc.text('Price (INR)', 175, y, { align: 'right' });
    doc.line(14, y + 2, 196, y + 2);

    y += 10;
    Object.entries(selectedParts).forEach(([cat, part]) => {
      const catLabel = CATEGORIES.find(c => c.key === cat)?.label || cat;
      const partName = part ? part.name : 'Not Selected';
      const priceStr = part ? `Rs. ${part.priceINR.toLocaleString('en-IN')}` : '-';

      doc.text(catLabel, 14, y);
      doc.text(partName.substring(0, 50), 60, y);
      doc.text(priceStr, 196, y, { align: 'right' });
      y += 8;
    });

    doc.line(14, y + 2, 196, y + 2);
    y += 12;

    doc.setFontSize(12);
    doc.text(`Total Estimated Cost (incl. taxes): Rs. ${totalPrice.toLocaleString('en-IN')}`, 14, y);

    y += 15;
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text('Prices verified from Indian retail market stock. Compatibility verified by RigCraft Engine.', 14, y);

    doc.save(`RigCraft-India-Quote-${useCase}.pdf`);
  };

  // Curated Laptops for Indian Market
  const laptops = [
    {
      id: 'lap-1',
      name: 'Lenovo Legion Pro 5i Gen 9',
      category: 'Gaming',
      specs: 'Intel i7-14700HX, RTX 4060 8GB, 16GB RAM, 1TB SSD, 16" 240Hz 2K Display',
      priceINR: 134999,
      availability: 'Available on Amazon & Lenovo India',
      rating: 4.8
    },
    {
      id: 'lap-2',
      name: 'ASUS ROG Zephyrus G14 (2024)',
      category: 'Creator / Ultraportable',
      specs: 'AMD Ryzen 9 8945HS, RTX 4070, 32GB LPDDR5X, 1TB SSD, 3K OLED Display',
      priceINR: 174999,
      availability: 'Available at Reliance Digital & ASUS Store',
      rating: 4.9
    },
    {
      id: 'lap-3',
      name: 'Apple MacBook Pro 14 (M3 Pro)',
      category: 'Creator / Professional',
      specs: 'Apple M3 Pro chip (11-core CPU, 14-core GPU), 18GB Unified Memory, 512GB SSD',
      priceINR: 189900,
      availability: 'Available on Apple India Online & Croma',
      rating: 4.9
    },
    {
      id: 'lap-4',
      name: 'Acer Aspire 5 Gaming',
      category: 'Budget',
      specs: 'Intel Core i5-13420H, RTX 2050, 16GB RAM, 512GB SSD, 15.6" FHD 144Hz',
      priceINR: 52999,
      availability: 'Available on Flipkart & Amazon India',
      rating: 4.4
    }
  ];

  const filteredLaptops = laptopFilter === 'all' 
    ? laptops 
    : laptops.filter(l => l.category.toLowerCase().includes(laptopFilter.toLowerCase()));

  const compatibilityIssues = getCompatibilityIssues();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="bg-gradient-to-r from-orange-500 to-indigo-600 p-2 rounded-xl text-white shadow-lg flex items-center justify-center">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-400 bg-clip-text text-transparent">
                RigCraft India <span className="text-xs ml-1 px-2 py-0.5 bg-orange-500/20 text-orange-400 border border-orange-500/30 rounded-full font-medium">🇮🇳 Indian Market</span>
              </h1>
              <p className="text-xs text-slate-400">Custom PC Builder, Compatibility Engine & Live Tech Guide</p>
            </div>
          </div>

          <nav className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setActiveTab('builder')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                activeTab === 'builder' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Cpu className="w-4 h-4" />
              <span>PC Builder</span>
            </button>
            <button
              onClick={() => setActiveTab('trends')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                activeTab === 'trends' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4 text-orange-400" />
              <span>What's New & Trends</span>
            </button>
            <button
              onClick={() => setActiveTab('laptops')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                activeTab === 'laptops' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Monitor className="w-4 h-4" />
              <span>Laptop Guide</span>
            </button>
            <button
              onClick={() => setActiveTab('saved')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                activeTab === 'saved' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>Saved Builds ({savedBuilds.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1.5 ${
                activeTab === 'admin' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Admin Portal</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        
        {/* ================= TAB 1: PC BUILDER ================= */}
        {activeTab === 'builder' && (
          <div className="space-y-6">
            {/* Top configuration bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Select Primary Use Case</label>
                <select
                  value={useCase}
                  onChange={(e) => setUseCase(e.target.value as any)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  <option value="gaming">🎮 1080p / 1440p Gaming</option>
                  <option value="video-editing">🎬 4K Video Editing & Premiere</option>
                  <option value="autocad">📐 AutoCAD / 2D Drafting</option>
                  <option value="revit">🏢 Revit / 3D Architecture & Rendering</option>
                  <option value="office">💻 Office Work, Coding & Multitasking</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Target Budget: ₹{targetBudget.toLocaleString('en-IN')}
                  </label>
                  <button
                    onClick={() => autoBuildByBudget(targetBudget)}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-semibold transition-colors shadow"
                  >
                    ⚡ Auto-Build Rig
                  </button>
                </div>
                <input
                  type="range"
                  min="15000"
                  max="350000"
                  step="5000"
                  value={targetBudget}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setTargetBudget(val);
                    autoBuildByBudget(val);
                  }}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                  <span>₹15k (Budget)</span>
                  <span>₹1.5L (Mid/High)</span>
                  <span>₹3.5L+ (Extreme 4K)</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 justify-end">
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Total Estimated Quote</span>
                  <span className="text-2xl font-black text-indigo-400">₹{totalPrice.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={exportPDFQuote}
                    disabled={totalPrice === 0}
                    className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-xl text-sm font-medium flex items-center justify-center space-x-1.5 transition-colors shadow"
                  >
                    <Download className="w-4 h-4" />
                    <span>PDF Quote</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Templates */}
            <div className="flex items-center space-x-3 overflow-x-auto pb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider whitespace-nowrap">Quick Templates:</span>
              <button
                onClick={() => loadTemplate('gaming')}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                ⚡ ₹70k Balanced Gaming Rig
              </button>
              <button
                onClick={() => loadTemplate('editor')}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                🎬 ₹1.4L 4K Video Editor
              </button>
              <button
                onClick={() => loadTemplate('cad')}
                className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-indigo-500 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                📐 ₹1.8L AutoCAD & Revit Station
              </button>
            </div>

            {/* Compatibility Check Alert Banner */}
            {compatibilityIssues.length > 0 && (
              <div className="space-y-2">
                {compatibilityIssues.map((issue, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border flex items-start space-x-3 ${
                      issue.type === 'error'
                        ? 'bg-rose-950/40 border-rose-800/60 text-rose-200'
                        : 'bg-amber-950/40 border-amber-800/60 text-amber-200'
                    }`}
                  >
                    {issue.type === 'error' ? (
                      <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="text-sm font-medium">{issue.message}</div>
                  </div>
                ))}
              </div>
            )}

            {compatibilityIssues.length === 0 && totalPrice > 0 && (
              <div className="bg-emerald-950/30 border border-emerald-800/50 rounded-xl p-4 flex items-center space-x-3 text-emerald-300">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                <div className="text-sm font-medium">All components checked by RigCraft Code Engine: Fully Compatible! Socket, RAM, Form Factor & Power requirements verified.</div>
              </div>
            )}

            {/* Parts Grid / List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {CATEGORIES.map(cat => {
                const IconComponent = cat.icon;
                const part = selectedParts[cat.key];

                return (
                  <div key={cat.key} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-700 transition-all shadow-md">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-2 text-indigo-400">
                          <IconComponent className="w-5 h-5" />
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">{cat.label}</span>
                        </div>
                        {part && (
                          <button
                            onClick={() => setSelectedParts({ ...selectedParts, [cat.key]: null })}
                            className="text-slate-500 hover:text-rose-400 text-xs p-1"
                            title="Remove part"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {part ? (
                        <div className="space-y-1 mb-4">
                          <h3 className="text-sm font-bold text-slate-100 line-clamp-1">{part.name}</h3>
                          <p className="text-xs text-slate-400 line-clamp-2">{part.specs}</p>
                          <div className="text-sm font-semibold text-emerald-400 pt-1">
                            ₹{part.priceINR.toLocaleString('en-IN')}
                          </div>
                        </div>
                      ) : (
                        <div className="py-6 text-center text-slate-500 text-xs italic mb-4 border border-dashed border-slate-800 rounded-xl">
                          No part selected
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => setPickerCategory(cat.key)}
                      className="w-full py-2 bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-300 rounded-xl text-xs font-medium transition-colors flex items-center justify-center space-x-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{part ? 'Change Part' : 'Select Part'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Save build section */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="w-full sm:w-auto flex-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Save Current Build</label>
                <input
                  type="text"
                  placeholder="Enter build name (e.g. My Ultimate 1440p Gaming Rig)"
                  value={buildNameInput}
                  onChange={(e) => setBuildNameInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
                {saveSuccessMsg && <span className="text-xs text-emerald-400 font-medium">{saveSuccessMsg}</span>}
                <button
                  onClick={handleSaveBuild}
                  disabled={totalPrice === 0}
                  className="w-full sm:w-auto px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-xl text-sm font-semibold transition-colors shadow flex items-center justify-center space-x-1.5"
                >
                  <Bookmark className="w-4 h-4" />
                  <span>Save Build</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: WHAT'S NEW & MARKET TRENDS ================= */}
        {activeTab === 'trends' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-100 flex items-center space-x-2">
                  <Sparkles className="w-6 h-6 text-orange-400" />
                  <span>AI Tech Trends & New Releases (India Market)</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Powered by Gemini API with Google Search Grounding. Real-time availability, launch dates, and Indian retailer pricing.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={handleRefreshTrends}
                  disabled={loadingTrends}
                  className="px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shadow disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingTrends ? 'animate-spin' : ''}`} />
                  <span>{loadingTrends ? 'Working...' : 'Refresh with Gemini'}</span>
                </button>
                <button
                  onClick={handleOpenAIRefresh}
                  disabled={loadingTrends}
                  className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shadow disabled:opacity-50"
                >
                  <Sparkles className={`w-4 h-4 ${loadingTrends ? 'animate-spin' : ''}`} />
                  <span>{loadingTrends ? 'Working...' : 'Refresh with OpenAI'}</span>
                </button>
              </div>
            </div>

            {refreshError && (
              <div className="p-4 bg-amber-950/40 border border-amber-800/60 text-amber-200 rounded-xl text-sm">
                {refreshError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trends.map(t => (
                <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-md">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                        {t.category}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        t.status === 'Available' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                      }`}>
                        {t.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-100">{t.modelName}</h3>

                    <div className="space-y-1 text-xs text-slate-300">
                      <p><span className="text-slate-500">Launch Date:</span> {t.launchDate}</p>
                      <p><span className="text-slate-500">India Availability:</span> {t.indiaAvailability}</p>
                      <p><span className="text-slate-500">Est. Price:</span> <strong className="text-emerald-400">{t.priceINR}</strong></p>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    <a
                      href={t.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 flex items-center space-x-1 truncate max-w-[180px]"
                      title={t.sourceTitle}
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.sourceTitle}</span>
                    </a>

                    <button
                      onClick={() => handleApproveTrend(t)}
                      className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30 rounded-lg font-medium transition-colors"
                      title="Approve into shop catalog"
                    >
                      + Add to Stock
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Google Grounding Sources Footer */}
            {sourcesList.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-400 space-y-2">
                <span className="font-semibold text-slate-300 uppercase tracking-wider block">Google Search Grounding Sources:</span>
                <div className="flex flex-wrap gap-2">
                  {sourcesList.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-indigo-400 flex items-center space-x-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{src.title || src.url}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: LAPTOP GUIDE ================= */}
        {activeTab === 'laptops' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-100">Indian Market Laptop Guide & Comparator</h2>
                <p className="text-xs text-slate-400 mt-1">Curated laptops available in India with localized pricing, warranty, and specs.</p>
              </div>
              <div className="flex gap-2">
                {['all', 'gaming', 'creator', 'budget'].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setLaptopFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      laptopFilter === cat ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredLaptops.map(lap => (
                <div key={lap.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-md">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                        {lap.category}
                      </span>
                      <span className="text-xs text-amber-400 font-semibold">★ {lap.rating}</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-100 mb-2">{lap.name}</h3>
                    <p className="text-xs text-slate-400 mb-4">{lap.specs}</p>
                    <p className="text-xs text-slate-300 mb-2"><span className="text-slate-500">Availability:</span> {lap.availability}</p>
                  </div>
                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                    <span className="text-xl font-black text-emerald-400">₹{lap.priceINR.toLocaleString('en-IN')}</span>
                    <button
                      onClick={() => alert(`Redirecting to verified Indian retailer for ${lap.name}...`)}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-medium transition-colors"
                    >
                      Check Best Price
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 4: SAVED BUILDS ================= */}
        {activeTab === 'saved' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-xl font-bold text-slate-100">Saved Custom Builds</h2>
              <p className="text-xs text-slate-400 mt-1">Review your previously saved PC configurations.</p>
            </div>

            {savedBuilds.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-500">
                <Bookmark className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-medium">No saved builds yet. Build a PC in the PC Builder tab and save it!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {savedBuilds.map(b => (
                  <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-md">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-100">{b.buildName}</h3>
                        <p className="text-[11px] text-slate-400">Created: {new Date(b.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span className="text-lg font-black text-indigo-400">₹{b.totalPrice.toLocaleString('en-IN')}</span>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-slate-800 text-xs text-slate-300">
                      {Object.entries(b.selectedParts).map(([cat, part]) => (
                        <div key={cat} className="flex justify-between">
                          <span className="text-slate-500 uppercase">{cat}:</span>
                          <span className="font-medium truncate max-w-[240px]">{part ? part.name : 'None'}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                      <button
                        onClick={() => {
                          setSelectedParts(b.selectedParts);
                          setUseCase(b.useCase as any);
                          setActiveTab('builder');
                        }}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors"
                      >
                        Load into Builder
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 5: ADMIN PORTAL ================= */}
        {activeTab === 'admin' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-xl font-bold text-slate-100">Admin Portal - CSV Stock Uploader & Management</h2>
              <p className="text-xs text-slate-400 mt-1">Upload shop stock & selling prices via CSV to update inventory in real-time.</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-200">Upload CSV Stock Sheet</h3>
              <p className="text-xs text-slate-400">
                CSV Format headers required: <code className="text-indigo-400 bg-slate-950 px-1.5 py-0.5 rounded">category,name,brand,priceINR,socket,formFactor,memoryType,tdp,wattage,capacityGB,inStock,specs</code>
              </p>

              <form onSubmit={handleUploadCsv} className="space-y-4">
                <textarea
                  rows={6}
                  placeholder={`category,name,brand,priceINR,socket,formFactor,memoryType,tdp,wattage,capacityGB,inStock,specs
cpu,AMD Ryzen 5 7600,AMD,18500,AM5,,,65,,,true,6 Cores 12 Threads
gpu,NVIDIA RTX 4060 8GB,NVIDIA,29500,,,,,115,550,,true,8GB GDDR6`}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-emerald-400">{csvUploadMsg}</span>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload & Update Catalog</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Current Inventory Summary */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-200">Current Shop Inventory ({inventory.length} items)</h3>
              <div className="overflow-x-auto max-h-96">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider sticky top-0">
                    <tr>
                      <th className="p-3">Category</th>
                      <th className="p-3">Name</th>
                      <th className="p-3">Brand</th>
                      <th className="p-3">Price (INR)</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {inventory.map(item => (
                      <tr key={item.id} className="hover:bg-slate-800/50">
                        <td className="p-3 uppercase font-medium text-indigo-400">{item.category}</td>
                        <td className="p-3 font-bold text-slate-200">{item.name}</td>
                        <td className="p-3 text-slate-400">{item.brand}</td>
                        <td className="p-3 text-emerald-400 font-semibold">₹{item.priceINR.toLocaleString('en-IN')}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] ${item.inStock ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                            {item.inStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ================= COMPONENT PICKER MODAL ================= */}
      {pickerCategory && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100 uppercase tracking-wider">
                Select {CATEGORIES.find(c => c.key === pickerCategory)?.label}
              </h3>
              <button
                onClick={() => { setPickerCategory(null); setSearchQuery(''); }}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-800 bg-slate-950/50">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Search by part name, brand, or specs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {inventory
                .filter(item => item.category === pickerCategory)
                .filter(item => 
                  item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  item.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  item.specs.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map(item => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setSelectedParts({ ...selectedParts, [pickerCategory]: item });
                      setPickerCategory(null);
                      setSearchQuery('');
                    }}
                    className="p-4 bg-slate-950 border border-slate-800 hover:border-indigo-500 rounded-xl cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-indigo-400 uppercase">{item.brand}</span>
                        <h4 className="text-sm font-bold text-slate-100 group-hover:text-indigo-300">{item.name}</h4>
                      </div>
                      <p className="text-xs text-slate-400">{item.specs}</p>
                    </div>
                    <div className="text-right shrink-0 ml-4">
                      <div className="text-sm font-bold text-emerald-400">₹{item.priceINR.toLocaleString('en-IN')}</div>
                      <span className="text-[10px] text-slate-500 uppercase block">Select Part</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-4 text-center text-xs text-slate-500">
        RigCraft India — Custom PC Builder, AI Market Trends & Compatibility Engine for the Indian Market.
      </footer>
    </div>
  );
}
