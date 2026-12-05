import React, { useState } from 'react';
import {
  AlertCircle,
  Bike,
  Car,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  HardHat,
  Layers,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
  Edit3,
  ChevronRight,
  GitBranch,
  Tag,
  Package,
} from 'lucide-react';
import {
  CatalogPart,
  CatalogService,
  VehicleModel,
  VehicleType,
  VehicleSegment,
  formatINR,
  getStoredCatalogParts,
  getStoredCatalogServices,
  getStoredVehicleModels,
  resetCatalogToDefault,
  saveStoredCatalogParts,
  saveStoredCatalogServices,
  saveStoredVehicleModels,
  generatePartModelNumber,
  getPartPriceForPath,
  getServicePriceForPath,
} from '../data/vehicleCatalog';
import {
  AgentProfile,
  AGENT_AVATAR_PATH,
  getStoredAgents,
  saveStoredAgents,
} from '../data/seedData';

interface CatalogManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogUpdated?: () => void;
}

export function CatalogManagerModal({
  isOpen,
  onClose,
  onCatalogUpdated,
}: CatalogManagerModalProps) {
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<
    'path-hierarchy' | 'vehicles' | 'parts' | 'services' | 'excel-csv' | 'agents' | 'code-guide'
  >('path-hierarchy');

  // Loaded catalogs
  const [vehicleModels, setVehicleModels] = useState<VehicleModel[]>(getStoredVehicleModels());
  const [catalogParts, setCatalogParts] = useState<CatalogPart[]>(getStoredCatalogParts());
  const [catalogServices, setCatalogServices] = useState<CatalogService[]>(getStoredCatalogServices());
  const [agents, setAgents] = useState<AgentProfile[]>(getStoredAgents());

  // =========================================================================
  // DEDICATED VEHICLE PATH HIERARCHY STATE:
  // [2-Wheeler | 4-Wheeler] -> [Brand] -> [Model] -> [Year] -> [Segment] -> [Parts/Services] -> [Model Num] -> [Price]
  // =========================================================================
  const [pathVehicleType, setPathVehicleType] = useState<VehicleType>('4-Wheeler');
  const [pathBrand, setPathBrand] = useState<string>('Hyundai');
  const [pathModel, setPathModel] = useState<string>('Creta');
  const [pathYear, setPathYear] = useState<number>(2022);
  const [pathSegment, setPathSegment] = useState<VehicleSegment>('Midsize Premium');
  const [pathItemFilter, setPathItemFilter] = useState<'all' | 'parts' | 'services'>('all');

  // Form states for adding items directly into this path
  const [newPathItemKind, setNewPathItemKind] = useState<'part' | 'service'>('part');
  const [newPathItemName, setNewPathItemName] = useState('');
  const [newPathItemCategory, setNewPathItemCategory] = useState('Braking');
  const [newPathItemModelNum, setNewPathItemModelNum] = useState('');
  const [newPathItemPrice, setNewPathItemPrice] = useState<number>(1850);
  const [newPathItemDesc, setNewPathItemDesc] = useState('');

  // Inline editing state for path items
  const [editingPathItemId, setEditingPathItemId] = useState<string | null>(null);
  const [editModelNumDraft, setEditModelNumDraft] = useState<string>('');
  const [editPriceDraft, setEditPriceDraft] = useState<number>(0);

  // New Agent Form State
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentStaffId, setNewAgentStaffId] = useState('');
  const [newAgentEmail, setNewAgentEmail] = useState('');
  const [newAgentPhone, setNewAgentPhone] = useState('');
  const [newAgentRole, setNewAgentRole] = useState('Senior Field Diagnostics Specialist');
  const [newAgentBay, setNewAgentBay] = useState('Van Unit 08 · Mobile Bay');
  const [newAgentHub, setNewAgentHub] = useState('HSR & Koramangala Hub');
  const [newAgentPin, setNewAgentPin] = useState('2026');
  const [newAgentCerts, setNewAgentCerts] = useState('ASE Master Automobile Technician, Bosch Level 3 Injection');

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Excel / CSV state
  const [importTarget, setImportTarget] = useState<'vehicles' | 'parts' | 'services'>('vehicles');
  const [csvFileName, setCsvFileName] = useState('');
  const [parsedDataPreview, setParsedDataPreview] = useState<{
    validCount: number;
    rows: any[];
    error?: string;
  } | null>(null);

  // CSV export helper
  const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent = [
      headers.join(','),
      ...rows.map((row) =>
        row
          .map((val) => {
            const str = String(val ?? '');
            return str.includes(',') || str.includes('"') || str.includes('\n')
              ? `"${str.replace(/"/g, '""')}"`
              : str;
          })
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showFeedback(`Exported ${filename} successfully!`);
  };

  // CSV parser helper (RFC-4180 compliant)
  const parseCSV = (text: string): string[][] => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (char === '\r' && nextChar === '\n') i++;
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell.trim());
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
    }

    return rows;
  };

  // Download Sample Blank Templates
  const handleDownloadTemplate = (type: 'vehicles' | 'parts' | 'services') => {
    if (type === 'vehicles') {
      downloadCSV('mechapro_vehicles_template.csv', [
        'Brand',
        'Model',
        'VehicleType',
        'Segment',
        'Years',
        'DefaultRegPrefix',
      ], [
        ['Hyundai', 'Creta', '4-Wheeler', 'Midsize Premium', '2020; 2021; 2022; 2023; 2024', 'KA 01 MJ'],
        ['Royal Enfield', 'Classic 350', '2-Wheeler', 'Premium Cruiser', '2021; 2022; 2023; 2024', 'KA 05 RE'],
        ['Tata', 'Nexon EV', '4-Wheeler', 'Compact Standard', '2022; 2023; 2024', 'KA 03 TN'],
      ]);
    } else if (type === 'parts') {
      downloadCSV('mechapro_spare_parts_template.csv', [
        'PartName',
        'Category',
        'PartNumberPattern',
        'Description',
        'Price_Compact',
        'Price_Midsize',
        'Price_SUV',
        'Price_Luxury',
      ], [
        ['Front Ceramic Brake Pads', 'Braking', 'BRK-PAD-OEM', 'Low-dust ceramic brake pads with anti-squeal shims', 2800, 6800, 7400, 11800],
        ['Full Synthetic Engine Oil 5W-40', 'Fluids & Lubricants', 'OIL-SYN-5W40', 'API SN / ACEA A3/B4 European formula (4L)', 2400, 3800, 4800, 7200],
        ['Laser Iridium Spark Plugs', 'Engine & Cooling', 'IGN-PLUG-IRID', 'High-ignitability fine wire iridium spark plugs', 1800, 3200, 3800, 6400],
      ]);
    } else {
      downloadCSV('mechapro_services_template.csv', [
        'ServiceName',
        'Category',
        'LaborHours',
        'Description',
        'Price_Compact',
        'Price_Midsize',
        'Price_SUV',
        'Price_Luxury',
      ], [
        ['Periodic Synthetic Oil Service', 'Scheduled Maintenance', 1.5, 'Complete oil sump drain, filter replacement, torque audit', 2200, 3800, 4400, 5800],
        ['Front Disc Brake Caliper Service', 'Braking & Suspension', 1.2, 'Slide pin degrease, silicone lube, rotor runout audit', 1600, 2800, 3200, 4600],
        ['50-Point OBD-II ECU Diagnostics', 'Diagnostic & Inspection', 0.8, 'Full dealer-grade scan across 14+ control modules', 999, 1499, 1699, 2499],
      ]);
    }
  };

  // Export Active Catalog
  const handleExportActiveCatalog = (type: 'vehicles' | 'parts' | 'services') => {
    if (type === 'vehicles') {
      const rows = vehicleModels.map((v) => [
        v.brand,
        v.model,
        v.vehicleType || '4-Wheeler',
        v.segment,
        (v.years || []).join('; '),
        v.defaultRegPrefix || 'KA 01 AB',
      ]);
      downloadCSV('mechapro_all_vehicles.csv', [
        'Brand',
        'Model',
        'VehicleType',
        'Segment',
        'Years',
        'DefaultRegPrefix',
      ], rows);
    } else if (type === 'parts') {
      const rows = catalogParts.map((p) => [
        p.name,
        p.category,
        p.partNumberPattern,
        p.description,
        p.pricesBySegment['Compact Standard'] || 0,
        p.pricesBySegment['Midsize Premium'] || 0,
        p.pricesBySegment['Rugged SUV'] || 0,
        p.pricesBySegment['Luxury European'] || 0,
      ]);
      downloadCSV('mechapro_all_spare_parts.csv', [
        'PartName',
        'Category',
        'PartNumberPattern',
        'Description',
        'Price_Compact',
        'Price_Midsize',
        'Price_SUV',
        'Price_Luxury',
      ], rows);
    } else {
      const rows = catalogServices.map((s) => [
        s.name,
        s.category,
        s.laborHours,
        s.description,
        s.pricesBySegment['Compact Standard'] || 0,
        s.pricesBySegment['Midsize Premium'] || 0,
        s.pricesBySegment['Rugged SUV'] || 0,
        s.pricesBySegment['Luxury European'] || 0,
      ]);
      downloadCSV('mechapro_all_services.csv', [
        'ServiceName',
        'Category',
        'LaborHours',
        'Description',
        'Price_Compact',
        'Price_Midsize',
        'Price_SUV',
        'Price_Luxury',
      ], rows);
    }
  };

  // Handle CSV file selection and parsing
  const handleCSVSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) {
          setParsedDataPreview({ validCount: 0, rows: [], error: 'Empty file' });
          return;
        }

        const rawRows = parseCSV(text);
        if (rawRows.length < 2) {
          setParsedDataPreview({ validCount: 0, rows: [], error: 'CSV file must have a header row and at least 1 data row.' });
          return;
        }

        const dataRows = rawRows.slice(1);

        if (importTarget === 'vehicles') {
          const parsedVehicles: VehicleModel[] = [];
          for (const row of dataRows) {
            const brand = row[0]?.trim();
            const model = row[1]?.trim();
            if (!brand || !model) continue;

            const vehicleType: VehicleType = (row[2]?.toLowerCase().includes('2') || row[2]?.toLowerCase().includes('bike') || row[2]?.toLowerCase().includes('scooter')) ? '2-Wheeler' : '4-Wheeler';
            const segment = (row[3]?.trim() as VehicleSegment) || (vehicleType === '2-Wheeler' ? 'Commuter Bike' : 'Midsize Premium');
            const yearsRaw = row[4] || '2021, 2022, 2023';
            const years = yearsRaw.split(/[;,]/).map((y) => parseInt(y.trim(), 10)).filter((y) => !isNaN(y) && y > 1990);
            const defaultRegPrefix = row[5]?.trim() || (vehicleType === '2-Wheeler' ? 'KA 05 RE' : 'KA 01 MJ');

            parsedVehicles.push({
              brand,
              model,
              vehicleType,
              segment,
              years: years.length > 0 ? years : [2021, 2022, 2023],
              defaultRegPrefix,
            });
          }
          setParsedDataPreview({ validCount: parsedVehicles.length, rows: parsedVehicles });
        } else if (importTarget === 'parts') {
          const parsedParts: CatalogPart[] = [];
          for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const name = row[0]?.trim();
            if (!name) continue;

            const category = (row[1]?.trim() as CatalogPart['category']) || 'Braking';
            const partNumberPattern = row[2]?.trim() || 'OEM-SPEC';
            const description = row[3]?.trim() || 'OEM spare part with warranty.';
            const pCompact = parseInt(row[4]?.replace(/[^\d]/g, ''), 10) || 2000;
            const pMidsize = parseInt(row[5]?.replace(/[^\d]/g, ''), 10) || 3500;
            const pSUV = parseInt(row[6]?.replace(/[^\d]/g, ''), 10) || 4500;
            const pLuxury = parseInt(row[7]?.replace(/[^\d]/g, ''), 10) || 8000;

            parsedParts.push({
              id: `part-csv-${Date.now()}-${i}`,
              name,
              category,
              partNumberPattern,
              description,
              pricesBySegment: {
                'Compact Standard': pCompact,
                'Midsize Premium': pMidsize,
                'Rugged SUV': pSUV,
                'Luxury European': pLuxury,
                'Commuter Bike': Math.round(pCompact * 0.4),
                'Scooter / Moped': Math.round(pCompact * 0.35),
                'Sports & Tourer': Math.round(pMidsize * 0.45),
                'Premium Cruiser': Math.round(pMidsize * 0.55),
              },
            });
          }
          setParsedDataPreview({ validCount: parsedParts.length, rows: parsedParts });
        } else {
          const parsedServices: CatalogService[] = [];
          for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const name = row[0]?.trim();
            if (!name) continue;

            const category = (row[1]?.trim() as CatalogService['category']) || 'Scheduled Maintenance';
            const laborHours = parseFloat(row[2]) || 1.0;
            const description = row[3]?.trim() || 'Precision service procedure.';
            const sCompact = parseInt(row[4]?.replace(/[^\d]/g, ''), 10) || 1500;
            const sMidsize = parseInt(row[5]?.replace(/[^\d]/g, ''), 10) || 2800;
            const sSUV = parseInt(row[6]?.replace(/[^\d]/g, ''), 10) || 3500;
            const sLuxury = parseInt(row[7]?.replace(/[^\d]/g, ''), 10) || 5200;

            parsedServices.push({
              id: `serv-csv-${Date.now()}-${i}`,
              name,
              category,
              laborHours,
              description,
              pricesBySegment: {
                'Compact Standard': sCompact,
                'Midsize Premium': sMidsize,
                'Rugged SUV': sSUV,
                'Luxury European': sLuxury,
                'Commuter Bike': Math.round(sCompact * 0.4),
                'Scooter / Moped': Math.round(sCompact * 0.35),
                'Sports & Tourer': Math.round(sMidsize * 0.45),
                'Premium Cruiser': Math.round(sMidsize * 0.55),
              },
            });
          }
          setParsedDataPreview({ validCount: parsedServices.length, rows: parsedServices });
        }
      } catch {
        setParsedDataPreview({ validCount: 0, rows: [], error: 'Failed to parse CSV file. Ensure it is saved in UTF-8 CSV format from Excel.' });
      }
    };
    reader.readAsText(file);
  };

  // Commit imported rows to Catalog & localStorage
  const handleApplyCSVImport = () => {
    if (!parsedDataPreview || parsedDataPreview.validCount === 0) return;

    if (importTarget === 'vehicles') {
      const merged = [...(parsedDataPreview.rows as VehicleModel[]), ...vehicleModels];
      // deduplicate by brand + model
      const uniqueMap = new Map<string, VehicleModel>();
      merged.forEach((item) => {
        const key = `${item.brand}::${item.model}`.toLowerCase();
        if (!uniqueMap.has(key)) uniqueMap.set(key, item);
      });
      const uniqueList = Array.from(uniqueMap.values());
      setVehicleModels(uniqueList);
      saveStoredVehicleModels(uniqueList);
      showFeedback(`Successfully imported ${parsedDataPreview.validCount} vehicles from CSV!`);
    } else if (importTarget === 'parts') {
      const merged = [...(parsedDataPreview.rows as CatalogPart[]), ...catalogParts];
      setCatalogParts(merged);
      saveStoredCatalogParts(merged);
      showFeedback(`Successfully imported ${parsedDataPreview.validCount} spare parts with pricing from CSV!`);
    } else {
      const merged = [...(parsedDataPreview.rows as CatalogService[]), ...catalogServices];
      setCatalogServices(merged);
      saveStoredCatalogServices(merged);
      showFeedback(`Successfully imported ${parsedDataPreview.validCount} services from CSV!`);
    }

    setParsedDataPreview(null);
    setCsvFileName('');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  // Form states for New Vehicle Model
  const [newVehicleType, setNewVehicleType] = useState<VehicleType>('4-Wheeler');
  const [newBrand, setNewBrand] = useState('Kia');
  const [customBrandInput, setCustomBrandInput] = useState('');
  const [newModel, setNewModel] = useState('');
  const [newYears, setNewYears] = useState('2020, 2021, 2022, 2023, 2024');
  const [newSegment, setNewSegment] = useState<VehicleSegment>('Midsize Premium');
  const [newRegPrefix, setNewRegPrefix] = useState('KA 01 KL');

  // Form states for New Spare Part
  const [newPartName, setNewPartName] = useState('');
  const [newPartCategory, setNewPartCategory] = useState<CatalogPart['category']>('Braking');
  const [newPartNumber, setNewPartNumber] = useState('');
  const [newPartDesc, setNewPartDesc] = useState('');
  const [partPriceCompact, setPartPriceCompact] = useState(2500);
  const [partPriceMidsize, setPartPriceMidsize] = useState(4500);
  const [partPriceSUV, setPartPriceSUV] = useState(5500);
  const [partPriceLuxury, setPartPriceLuxury] = useState(9000);

  // Form states for New Service
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState<CatalogService['category']>(
    'Scheduled Maintenance'
  );
  const [newLaborHours, setNewLaborHours] = useState(1.5);
  const [newServiceDesc, setNewServiceDesc] = useState('');
  const [servPriceCompact, setServPriceCompact] = useState(1800);
  const [servPriceMidsize, setServPriceMidsize] = useState(3200);
  const [servPriceSUV, setServPriceSUV] = useState(4000);
  const [servPriceLuxury, setServPriceLuxury] = useState(5800);

  // Existing brands list
  const existingBrands = Array.from(new Set(vehicleModels.map((m) => m.brand)));

  // Add Vehicle Model
  const handleAddVehicle = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveBrand = newBrand === '__NEW__' ? customBrandInput.trim() : newBrand.trim();
    if (!effectiveBrand || !newModel.trim()) {
      showFeedback('Please provide both brand and model name');
      return;
    }

    const parsedYears = newYears
      .split(',')
      .map((y) => parseInt(y.trim(), 10))
      .filter((y) => !isNaN(y) && y > 1990 && y < 2035);

    if (parsedYears.length === 0) {
      showFeedback('Please enter at least one valid year (e.g. 2021, 2022, 2023)');
      return;
    }

    const newVehicleEntry: VehicleModel = {
      brand: effectiveBrand,
      model: newModel.trim(),
      years: parsedYears,
      segment: newSegment,
      vehicleType: newVehicleType,
      defaultRegPrefix: newRegPrefix.trim() || (newVehicleType === '2-Wheeler' ? 'KA 05 RE' : 'KA 01 AB'),
    };

    const updated = [newVehicleEntry, ...vehicleModels];
    setVehicleModels(updated);
    saveStoredVehicleModels(updated);
    setNewModel('');
    if (newBrand === '__NEW__') {
      setNewBrand(effectiveBrand);
      setCustomBrandInput('');
    }
    showFeedback(`Vehicle ${effectiveBrand} ${newModel} (${newVehicleType}) added to catalog!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Add Spare Part
  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartName.trim()) {
      showFeedback('Please provide a spare part name');
      return;
    }

    const id = `part-custom-${Date.now()}`;
    const pCompact = Number(partPriceCompact) || 1500;
    const pMidsize = Number(partPriceMidsize) || 3000;
    const pSUV = Number(partPriceSUV) || 4000;
    const pLuxury = Number(partPriceLuxury) || 7500;

    const newPart: CatalogPart = {
      id,
      name: newPartName.trim(),
      category: newPartCategory,
      partNumberPattern: newPartNumber.trim() || 'OEM-SPEC',
      description: newPartDesc.trim() || 'OEM certified replacement spare part with warranty.',
      pricesBySegment: {
        'Compact Standard': pCompact,
        'Midsize Premium': pMidsize,
        'Rugged SUV': pSUV,
        'Luxury European': pLuxury,
        'Commuter Bike': Math.round(pCompact * 0.4),
        'Scooter / Moped': Math.round(pCompact * 0.35),
        'Sports & Tourer': Math.round(pMidsize * 0.45),
        'Premium Cruiser': Math.round(pMidsize * 0.55),
      },
    };

    const updated = [newPart, ...catalogParts];
    setCatalogParts(updated);
    saveStoredCatalogParts(updated);
    setNewPartName('');
    setNewPartNumber('');
    setNewPartDesc('');
    showFeedback(`Spare part "${newPart.name}" added to pricing matrix across all 8 segments!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Add Service
  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) {
      showFeedback('Please provide a service name');
      return;
    }

    const id = `serv-custom-${Date.now()}`;
    const sCompact = Number(servPriceCompact) || 1500;
    const sMidsize = Number(servPriceMidsize) || 2800;
    const sSUV = Number(servPriceSUV) || 3500;
    const sLuxury = Number(servPriceLuxury) || 5200;

    const newServ: CatalogService = {
      id,
      name: newServiceName.trim(),
      category: newServiceCategory,
      laborHours: Number(newLaborHours) || 1.0,
      description: newServiceDesc.trim() || 'Precision certified technician procedure with audit log.',
      pricesBySegment: {
        'Compact Standard': sCompact,
        'Midsize Premium': sMidsize,
        'Rugged SUV': sSUV,
        'Luxury European': sLuxury,
        'Commuter Bike': Math.round(sCompact * 0.4),
        'Scooter / Moped': Math.round(sCompact * 0.35),
        'Sports & Tourer': Math.round(sMidsize * 0.45),
        'Premium Cruiser': Math.round(sMidsize * 0.55),
      },
    };

    const updated = [newServ, ...catalogServices];
    setCatalogServices(updated);
    saveStoredCatalogServices(updated);
    setNewServiceName('');
    setNewServiceDesc('');
    showFeedback(`Service "${newServ.name}" added to catalog across all 8 segments!`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Delete items
  const handleDeleteVehicle = (modelName: string, brand: string) => {
    const updated = vehicleModels.filter((m) => !(m.model === modelName && m.brand === brand));
    setVehicleModels(updated);
    saveStoredVehicleModels(updated);
    showFeedback(`Removed ${brand} ${modelName}`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleDeletePart = (id: string) => {
    const updated = catalogParts.filter((p) => p.id !== id);
    setCatalogParts(updated);
    saveStoredCatalogParts(updated);
    showFeedback('Removed spare part from catalog');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleDeleteService = (id: string) => {
    const updated = catalogServices.filter((s) => s.id !== id);
    setCatalogServices(updated);
    saveStoredCatalogServices(updated);
    showFeedback('Removed service from catalog');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Add & Delete Field Agent
  const handleAddAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentName.trim() || !newAgentStaffId.trim()) {
      showFeedback('Please provide both Field Technician Name and Staff ID.');
      return;
    }

    const formattedId = newAgentStaffId.trim().toUpperCase().startsWith('MP-')
      ? newAgentStaffId.trim().toUpperCase()
      : `MP-${newAgentStaffId.trim().toUpperCase()}`;

    if (agents.some((a) => a.staffId.toUpperCase() === formattedId)) {
      showFeedback(`Technician ID ${formattedId} already exists on roster.`);
      return;
    }

    const emailToUse = newAgentEmail.trim() || `${formattedId.toLowerCase().replace(/[^a-z0-9]/g, '')}@mechapro.internal`;

    const newAgent: AgentProfile = {
      id: `agent-${Date.now()}`,
      staffId: formattedId,
      securityPin: newAgentPin.trim() || '2026',
      name: newAgentName.trim(),
      role: newAgentRole.trim() || 'Field Service Specialist',
      bay_unit: newAgentBay.trim() || 'Van Unit 08 · Mobile Bay',
      assigned_hub: newAgentHub.trim() || 'Electronic City & Sarjapur Hub',
      phone: newAgentPhone.trim() || '+91 98800 00000',
      email: emailToUse,
      avatarUrl: AGENT_AVATAR_PATH,
      certifications: newAgentCerts
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      status: 'On Duty',
    };

    const updated = [newAgent, ...agents];
    setAgents(updated);
    saveStoredAgents(updated);

    setNewAgentName('');
    setNewAgentStaffId('');
    setNewAgentEmail('');
    setNewAgentPhone('');
    showFeedback(`Field technician "${newAgent.name}" (#${newAgent.staffId}) registered! They can now log in at the Staff portal.`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleDeleteAgent = (staffId: string) => {
    if (agents.length <= 1) {
      showFeedback('At least one field technician must remain on roster.');
      return;
    }
    const updated = agents.filter((a) => a.staffId !== staffId);
    setAgents(updated);
    saveStoredAgents(updated);
    showFeedback(`Removed technician #${staffId} from roster.`);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Reset
  const handleReset = () => {
    if (window.confirm('Reset all catalog customizations back to default factory seed data?')) {
      resetCatalogToDefault();
      setVehicleModels(getStoredVehicleModels());
      setCatalogParts(getStoredCatalogParts());
      setCatalogServices(getStoredCatalogServices());
      showFeedback('Catalog reset to factory defaults.');
      if (onCatalogUpdated) onCatalogUpdated();
    }
  };

  // Copy code helper
  const copyCodeToClipboard = () => {
    const sampleCode = `// Add to src/data/vehicleCatalog.ts

// 1. VEHICLE MODEL EXAMPLE:
{
  brand: 'Kia',
  model: 'Seltos / Seltos Facelift',
  years: [2020, 2021, 2022, 2023, 2024],
  segment: 'Midsize Premium',
  defaultRegPrefix: 'KA 01 KS',
},

// 2. SPARE PART EXAMPLE:
{
  id: 'part-brake-rotors-front',
  name: 'Front Ventilated Brake Disc Rotors (Pair)',
  category: 'Braking',
  partNumberPattern: 'BRK-ROTOR-VENT',
  description: 'High-carbon anti-rust coated ventilated rotors balancing thermal heat soak.',
  pricesBySegment: {
    'Compact Standard': 3800,
    'Midsize Premium': 6900,
    'Rugged SUV': 8500,
    'Luxury European': 14800,
  },
},

// 3. SERVICE EXAMPLE:
{
  id: 'serv-wheel-alignment-laser',
  name: 'Laser 4-Wheel Alignment & Road-Force Balancing',
  category: 'Braking & Suspension',
  laborHours: 1.0,
  description: 'Precision digital camber, toe and thrust-angle alignment with wheel balancing.',
  pricesBySegment: {
    'Compact Standard': 1200,
    'Midsize Premium': 1800,
    'Rugged SUV': 2200,
    'Luxury European': 3400,
  },
},`;

    navigator.clipboard.writeText(sampleCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 3000);
  };

  // =========================================================================
  // PATH HIERARCHY COMPUTED VALUES & HANDLERS
  // =========================================================================
  const pathAvailableBrands = React.useMemo(() => {
    return Array.from(new Set(vehicleModels.filter((m) => m.vehicleType === pathVehicleType).map((m) => m.brand)));
  }, [vehicleModels, pathVehicleType]);

  const pathAvailableModels = React.useMemo(() => {
    return vehicleModels.filter((m) => m.vehicleType === pathVehicleType && m.brand === pathBrand);
  }, [vehicleModels, pathVehicleType, pathBrand]);

  const currentPathVehicle = React.useMemo(() => {
    return pathAvailableModels.find((m) => m.model === pathModel) || pathAvailableModels[0] || null;
  }, [pathAvailableModels, pathModel]);

  const pathAvailableYears = React.useMemo(() => {
    return currentPathVehicle ? currentPathVehicle.years : [2021, 2022, 2023, 2024];
  }, [currentPathVehicle]);

  const handlePathTypeChange = (type: VehicleType) => {
    setPathVehicleType(type);
    const brands = Array.from(new Set(vehicleModels.filter((m) => m.vehicleType === type).map((m) => m.brand)));
    const firstBrand = brands[0] || (type === '2-Wheeler' ? 'Royal Enfield' : 'Hyundai');
    setPathBrand(firstBrand);
    const models = vehicleModels.filter((m) => m.vehicleType === type && m.brand === firstBrand);
    const firstModel = models[0]?.model || (type === '2-Wheeler' ? 'Classic 350' : 'Creta');
    setPathModel(firstModel);
    const firstDef = models[0];
    if (firstDef) {
      setPathYear(firstDef.years[0] || 2022);
      setPathSegment(firstDef.segment);
    }
  };

  const handlePathBrandChange = (brand: string) => {
    setPathBrand(brand);
    const models = vehicleModels.filter((m) => m.vehicleType === pathVehicleType && m.brand === brand);
    if (models.length > 0) {
      const first = models[0];
      setPathModel(first.model);
      setPathYear(first.years[0] || 2022);
      setPathSegment(first.segment);
    }
  };

  const handlePathModelChange = (modelName: string) => {
    setPathModel(modelName);
    const def = vehicleModels.find((m) => m.vehicleType === pathVehicleType && m.brand === pathBrand && m.model === modelName);
    if (def) {
      setPathYear(def.years[0] || 2022);
      setPathSegment(def.segment);
    }
  };

  const pathPartsList = React.useMemo(() => {
    return catalogParts.filter((p) => {
      if (p.vehicleType && p.vehicleType !== 'All' && p.vehicleType !== pathVehicleType) return false;
      if (p.specificBrand && p.specificBrand !== pathBrand) return false;
      if (p.specificModel && p.specificModel !== pathModel) return false;
      if (p.specificYear && p.specificYear !== pathYear) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.partNumberPattern.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalogParts, pathVehicleType, pathBrand, pathModel, pathYear, searchQuery]);

  const pathServicesList = React.useMemo(() => {
    return catalogServices.filter((s) => {
      if (s.vehicleType && s.vehicleType !== 'All' && s.vehicleType !== pathVehicleType) return false;
      if (s.specificBrand && s.specificBrand !== pathBrand) return false;
      if (s.specificModel && s.specificModel !== pathModel) return false;
      if (s.specificYear && s.specificYear !== pathYear) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalogServices, pathVehicleType, pathBrand, pathModel, pathYear, searchQuery]);

  const handleAddPathItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPathItemName.trim()) {
      showFeedback('Please provide an item name');
      return;
    }
    const modelNum = newPathItemModelNum.trim() || `OEM-${newPathItemCategory.substring(0,3).toUpperCase()}-${pathBrand.replace(/[^a-zA-Z0-9]/g, '').substring(0,3).toUpperCase()}-${pathModel.replace(/[^a-zA-Z0-9]/g, '').substring(0,3).toUpperCase()}-${String(pathYear).slice(-2)}`;
    const price = Number(newPathItemPrice) || 990;

    if (newPathItemKind === 'part') {
      const newPart: CatalogPart = {
        id: `part-custom-${Date.now()}`,
        name: newPathItemName.trim(),
        category: (newPathItemCategory as any) || 'Braking',
        partNumberPattern: modelNum,
        description: newPathItemDesc.trim() || `OEM component configured for ${pathYear} ${pathBrand} ${pathModel} (${pathSegment}).`,
        vehicleType: pathVehicleType,
        specificBrand: pathBrand,
        specificModel: pathModel,
        specificYear: pathYear,
        specificSegment: pathSegment,
        customPrice: price,
        pricesBySegment: {
          'Compact Standard': price,
          'Midsize Premium': price,
          'Rugged SUV': price,
          'Luxury European': price,
          'Commuter Bike': price,
          'Scooter / Moped': price,
          'Sports & Tourer': price,
          'Premium Cruiser': price,
        },
      };
      const updated = [newPart, ...catalogParts];
      setCatalogParts(updated);
      saveStoredCatalogParts(updated);
      showFeedback(`Added part "${newPart.name}" [${modelNum}] to ${pathBrand} ${pathModel}!`);
    } else {
      const newServ: CatalogService = {
        id: `serv-custom-${Date.now()}`,
        name: newPathItemName.trim(),
        category: (newPathItemCategory as any) || 'Scheduled Maintenance',
        laborHours: 1.0,
        serviceCode: modelNum,
        description: newPathItemDesc.trim() || `Service operation calibrated for ${pathYear} ${pathBrand} ${pathModel}.`,
        vehicleType: pathVehicleType,
        specificBrand: pathBrand,
        specificModel: pathModel,
        specificYear: pathYear,
        specificSegment: pathSegment,
        customPrice: price,
        pricesBySegment: {
          'Compact Standard': price,
          'Midsize Premium': price,
          'Rugged SUV': price,
          'Luxury European': price,
          'Commuter Bike': price,
          'Scooter / Moped': price,
          'Sports & Tourer': price,
          'Premium Cruiser': price,
        },
      };
      const updated = [newServ, ...catalogServices];
      setCatalogServices(updated);
      saveStoredCatalogServices(updated);
      showFeedback(`Added service "${newServ.name}" [${modelNum}] to ${pathBrand} ${pathModel}!`);
    }

    setNewPathItemName('');
    setNewPathItemModelNum('');
    setNewPathItemDesc('');
    if (onCatalogUpdated) onCatalogUpdated();
  };

  const handleSaveInlineEdit = (id: string, kind: 'part' | 'service') => {
    if (kind === 'part') {
      const updated = catalogParts.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          partNumberPattern: editModelNumDraft.trim() || p.partNumberPattern,
          customPrice: editPriceDraft > 0 ? editPriceDraft : p.customPrice,
          pricesBySegment: {
            ...p.pricesBySegment,
            [pathSegment]: editPriceDraft > 0 ? editPriceDraft : (p.pricesBySegment[pathSegment] || 1000),
          },
        };
      });
      setCatalogParts(updated);
      saveStoredCatalogParts(updated);
      showFeedback(`Updated part details on path!`);
    } else {
      const updated = catalogServices.map((s) => {
        if (s.id !== id) return s;
        return {
          ...s,
          serviceCode: editModelNumDraft.trim() || s.serviceCode,
          customPrice: editPriceDraft > 0 ? editPriceDraft : s.customPrice,
          pricesBySegment: {
            ...s.pricesBySegment,
            [pathSegment]: editPriceDraft > 0 ? editPriceDraft : (s.pricesBySegment[pathSegment] || 1200),
          },
        };
      });
      setCatalogServices(updated);
      saveStoredCatalogServices(updated);
      showFeedback(`Updated service details on path!`);
    }
    setEditingPathItemId(null);
    if (onCatalogUpdated) onCatalogUpdated();
  };

  // Filter lists
  const filteredVehicles = vehicleModels.filter(
    (v) =>
      v.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.segment.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredParts = catalogParts.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.partNumberPattern.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredServices = catalogServices.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4 sm:p-6 overflow-y-auto animate-fadeIn">
      <div className="relative w-full max-w-5xl bg-[#0D0D0D] border border-[#333333] shadow-2xl p-6 sm:p-7 space-y-6 max-h-[92vh] flex flex-col">
        {/* MODAL HEADER */}
        <div className="flex items-start justify-between pb-4 border-b border-[#222222] shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#A3E635]" />
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#A3E635]">
                MECHAMO CATALOG & PRICING ENGINE
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold uppercase text-white mt-1">
              Add New Brands, Vehicles, Parts & Services
            </h2>
            <p className="text-xs text-[#888888] mt-0.5">
              Manage pre-loaded engineering models, segment price multipliers, OEM spare parts, and labor services.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              title="Reset to factory seed catalog"
              className="px-2.5 py-1.5 bg-[#141414] hover:bg-[#1E1E1E] border border-[#2B2B2B] text-[11px] font-mono-tech text-[#888888] hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span className="hidden sm:inline">Reset Defaults</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#888888] hover:text-white cursor-pointer"
              aria-label="Close catalog manager"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {feedback && (
          <div className="p-3 bg-[#172210] border border-[#36541D] text-xs font-mono-tech text-[#A3E635] flex items-center gap-2 shrink-0">
            <Check size={14} />
            <span>{feedback}</span>
          </div>
        )}

        {/* TOP TAB CONTROLS */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex border border-[#2A2A2A] bg-[#0A0A0A] p-0.5">
            <button
              type="button"
              data-testid="tab-path-hierarchy-btn"
              onClick={() => setActiveTab('path-hierarchy')}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'path-hierarchy' ? 'bg-[#A3E635] text-black font-extrabold shadow-xs' : 'text-[#888888] hover:text-white'
              }`}
            >
              <GitBranch size={13} />
              <span>🌲 Vehicle Path Hierarchy</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vehicles')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'vehicles' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Car size={13} />
              <span>1. Vehicle Models ({vehicleModels.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('parts')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'parts' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Layers size={13} />
              <span>2. Spare Parts ({catalogParts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('services')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'services' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Wrench size={13} />
              <span>3. Services & Labor ({catalogServices.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('excel-csv')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'excel-csv' ? 'bg-[#A3E635] text-black font-bold' : 'text-[#888888] hover:text-white'
              }`}
            >
              <FileSpreadsheet size={13} />
              <span>4. Excel / CSV Bulk Tools</span>
            </button>
            <button
              type="button"
              data-testid="tab-field-agents-btn"
              onClick={() => setActiveTab('agents')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'agents' ? 'bg-[#FF7A00] text-black font-bold' : 'text-[#888888] hover:text-white'
              }`}
            >
              <UserCheck size={13} />
              <span>5. Field Technicians ({agents.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('code-guide')}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'code-guide' ? 'bg-[#FF7A00] text-black' : 'text-[#888888] hover:text-white'
              }`}
            >
              <Sparkles size={13} />
              <span>Code Structure Guide</span>
            </button>
          </div>

          <div className="relative w-full sm:w-60">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#666666]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search catalog..."
              className="w-full bg-[#111111] border border-[#262626] text-xs text-white pl-8 pr-3 py-1.5 outline-none focus:border-[#FF7A00]"
            />
          </div>
        </div>

        {/* TAB CONTENTS (SCROLLABLE) */}
        <div className="flex-1 overflow-y-auto space-y-6 pr-1">
          {/* ======================================================== */}
          {/* TAB 0: VEHICLE PATH HIERARCHY MANAGER                     */}
          {/* 2W/4W -> Brand -> Model -> Year -> Segment -> Parts -> Model Num -> Price */}
          {/* ======================================================== */}
          {activeTab === 'path-hierarchy' && (
            <div className="space-y-6">
              {/* PATH DRILL-DOWN SELECTOR BAR */}
              <div className="p-4 sm:p-5 bg-[#111111] border border-[#2D2D2D] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#222222] gap-2">
                  <div>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#A3E635] font-bold block">
                      HIERARCHICAL VEHICLE PATH DRILL-DOWN
                    </span>
                    <h3 className="font-display text-lg font-bold text-white uppercase mt-0.5">
                      Select Vehicle Path to Manage Spares & Services
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono-tech text-[#888888] bg-[#181818] px-2.5 py-1 border border-[#2A2A2A]">
                    {pathPartsList.length} Spares · {pathServicesList.length} Services
                  </span>
                </div>

                {/* 5-STEP PATH CONTROLS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  {/* 1. Vehicle Type */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-semibold">
                      1. Category
                    </label>
                    <div className="flex border border-[#333333] bg-[#181818] p-0.5">
                      <button
                        type="button"
                        onClick={() => handlePathTypeChange('4-Wheeler')}
                        className={`flex-1 py-1.5 text-center font-bold text-[11px] transition-colors cursor-pointer ${
                          pathVehicleType === '4-Wheeler' ? 'bg-[#FF7A00] text-black font-extrabold' : 'text-[#888888] hover:text-white'
                        }`}
                      >
                        🚗 4-Wheeler
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePathTypeChange('2-Wheeler')}
                        className={`flex-1 py-1.5 text-center font-bold text-[11px] transition-colors cursor-pointer ${
                          pathVehicleType === '2-Wheeler' ? 'bg-[#A3E635] text-black font-extrabold' : 'text-[#888888] hover:text-white'
                        }`}
                      >
                        🏍️ 2-Wheeler
                      </button>
                    </div>
                  </div>

                  {/* 2. Brand */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-semibold">
                      2. Brand
                    </label>
                    <select
                      value={pathBrand}
                      onChange={(e) => handlePathBrandChange(e.target.value)}
                      className="w-full bg-[#181818] border border-[#333333] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {pathAvailableBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Model */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-semibold">
                      3. Model
                    </label>
                    <select
                      value={pathModel}
                      onChange={(e) => handlePathModelChange(e.target.value)}
                      className="w-full bg-[#181818] border border-[#333333] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {pathAvailableModels.map((m) => (
                        <option key={m.model} value={m.model}>
                          {m.model}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 4. Year */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-semibold">
                      4. Year
                    </label>
                    <select
                      value={pathYear}
                      onChange={(e) => setPathYear(Number(e.target.value))}
                      className="w-full bg-[#181818] border border-[#333333] focus:border-[#FF7A00] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer font-mono-tech"
                    >
                      {pathAvailableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 5. Segment */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono-tech uppercase text-[#888888] font-semibold">
                      5. Segment
                    </label>
                    <select
                      value={pathSegment}
                      onChange={(e) => setPathSegment(e.target.value as VehicleSegment)}
                      className="w-full bg-[#181818] border border-[#333333] focus:border-[#A3E635] text-[#A3E635] font-semibold px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {[
                        'Midsize Premium',
                        'Compact Standard',
                        'Rugged SUV',
                        'Luxury European',
                        'Commuter Bike',
                        'Scooter / Moped',
                        'Sports & Tourer',
                        'Premium Cruiser',
                      ].map((seg) => (
                        <option key={seg} value={seg}>
                          {seg}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* ACTIVE PATH BREADCRUMB STRIP */}
                <div className="p-3 bg-[#0D0D0D] border border-[#262626] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono-tech">
                    <span className="text-[#888888] text-[11px]">ACTIVE PATH:</span>
                    <span className="px-2 py-0.5 bg-[#1F170D] border border-[#FF7A00]/40 text-[#FF7A00] font-bold">
                      {pathVehicleType}
                    </span>
                    <span className="text-[#555555]">➔</span>
                    <span className="px-2 py-0.5 bg-[#181818] text-white border border-[#333333]">
                      {pathBrand}
                    </span>
                    <span className="text-[#555555]">➔</span>
                    <span className="px-2 py-0.5 bg-[#181818] text-white border border-[#333333]">
                      {pathModel}
                    </span>
                    <span className="text-[#555555]">➔</span>
                    <span className="px-2 py-0.5 bg-[#181818] text-white border border-[#333333]">
                      {pathYear}
                    </span>
                    <span className="text-[#555555]">➔</span>
                    <span className="px-2 py-0.5 bg-[#141F0D] border border-[#A3E635]/40 text-[#A3E635] font-bold">
                      {pathSegment}
                    </span>
                  </div>

                  {/* Filter Switcher: All | Spares | Services */}
                  <div className="inline-flex border border-[#2A2A2A] bg-[#141414] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPathItemFilter('all')}
                      className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        pathItemFilter === 'all' ? 'bg-[#FF7A00] text-black font-extrabold' : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      All ({pathPartsList.length + pathServicesList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPathItemFilter('parts')}
                      className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        pathItemFilter === 'parts' ? 'bg-[#FF7A00] text-black font-extrabold' : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      Parts Only ({pathPartsList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPathItemFilter('services')}
                      className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        pathItemFilter === 'services' ? 'bg-[#A3E635] text-black font-extrabold' : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      Services Only ({pathServicesList.length})
                    </button>
                  </div>
                </div>
              </div>

              {/* QUICK ADD ITEM TO THIS PATH FORM */}
              <form
                onSubmit={handleAddPathItem}
                className="p-4 sm:p-5 bg-[#141414] border border-[#2A2A2A] space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#222222] gap-1">
                  <div className="flex items-center gap-2">
                    <Plus size={15} className="text-[#FF7A00]" />
                    <strong className="text-xs uppercase font-mono-tech text-white">
                      Add Spare Part or Service to this Exact Path
                    </strong>
                  </div>
                  <span className="text-[11px] font-mono-tech text-[#A3E635]">
                    Path: {pathBrand} {pathModel} ({pathYear} · {pathSegment})
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                  {/* Kind: Part vs Service */}
                  <div className="space-y-1">
                    <span className="block text-[10px] font-mono-tech uppercase text-[#888888]">Kind</span>
                    <select
                      value={newPathItemKind}
                      onChange={(e) => setNewPathItemKind(e.target.value as any)}
                      className="w-full bg-[#1C1C1C] border border-[#333333] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      <option value="part">📦 Spare Part</option>
                      <option value="service">🔧 Service Labor</option>
                    </select>
                  </div>

                  {/* Item Name */}
                  <div className="lg:col-span-2 space-y-1">
                    <span className="block text-[10px] font-mono-tech uppercase text-[#888888]">
                      {newPathItemKind === 'part' ? 'Part Name' : 'Service Name'}
                    </span>
                    <input
                      type="text"
                      required
                      value={newPathItemName}
                      onChange={(e) => setNewPathItemName(e.target.value)}
                      placeholder={newPathItemKind === 'part' ? 'e.g. Ceramic Front Brake Pads' : 'e.g. Throttle Body Cleaning'}
                      className="w-full bg-[#1C1C1C] border border-[#333333] text-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Category */}
                  <div className="space-y-1">
                    <span className="block text-[10px] font-mono-tech uppercase text-[#888888]">Category</span>
                    <select
                      value={newPathItemCategory}
                      onChange={(e) => setNewPathItemCategory(e.target.value)}
                      className="w-full bg-[#1C1C1C] border border-[#333333] text-white px-2.5 py-1.5 text-xs outline-none cursor-pointer"
                    >
                      {newPathItemKind === 'part' ? (
                        <>
                          <option value="Braking">Braking</option>
                          <option value="Filters">Filters</option>
                          <option value="Fluids & Lubricants">Fluids & Lubricants</option>
                          <option value="Engine & Cooling">Engine & Cooling</option>
                          <option value="Electrical">Electrical</option>
                          <option value="Wipers & Exterior">Wipers & Exterior</option>
                          <option value="Drivetrain & Chain">Drivetrain & Chain</option>
                        </>
                      ) : (
                        <>
                          <option value="Scheduled Maintenance">Scheduled Maintenance</option>
                          <option value="Diagnostic & Inspection">Diagnostic & Inspection</option>
                          <option value="Braking & Suspension">Braking & Suspension</option>
                          <option value="Detailing & Wash">Detailing & Wash</option>
                          <option value="Chain & Drivetrain">Chain & Drivetrain</option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Part Model Number / SKU */}
                  <div className="space-y-1">
                    <span className="block text-[10px] font-mono-tech uppercase text-[#888888]">
                      Model Num of Part
                    </span>
                    <input
                      type="text"
                      value={newPathItemModelNum}
                      onChange={(e) => setNewPathItemModelNum(e.target.value)}
                      placeholder={`e.g. BRK-PAD-${pathBrand.substring(0,3).toUpperCase()}-${String(pathYear).slice(-2)}`}
                      className="w-full bg-[#1C1C1C] border border-[#333333] text-white px-2.5 py-1.5 text-xs outline-none font-mono-tech focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Price */}
                  <div className="space-y-1">
                    <span className="block text-[10px] font-mono-tech uppercase text-[#888888]">
                      Price (₹)
                    </span>
                    <input
                      type="number"
                      required
                      min={1}
                      value={newPathItemPrice}
                      onChange={(e) => setNewPathItemPrice(Number(e.target.value))}
                      className="w-full bg-[#1C1C1C] border border-[#333333] text-[#FF7A00] font-bold px-2.5 py-1.5 text-xs outline-none font-mono-tech focus:border-[#FF7A00]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                  <input
                    type="text"
                    value={newPathItemDesc}
                    onChange={(e) => setNewPathItemDesc(e.target.value)}
                    placeholder="Technical description or OEM warranty coverage note..."
                    className="flex-1 bg-[#1C1C1C] border border-[#333333] text-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FF7A00]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold uppercase tracking-wider text-xs cursor-pointer whitespace-nowrap"
                  >
                    + Add to Path
                  </button>
                </div>
              </form>

              {/* LIST OF SPARES & SERVICES FOR THIS PATH */}
              <div className="border border-[#262626] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#161616] border-b border-[#242424] flex items-center justify-between text-xs font-mono-tech">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-bold uppercase">
                      Configured Spares & Services ({pathItemFilter === 'services' ? pathServicesList.length : pathItemFilter === 'parts' ? pathPartsList.length : pathPartsList.length + pathServicesList.length})
                    </span>
                    <span className="text-[#777777]">|</span>
                    <span className="text-[#A3E635]">
                      {pathBrand} {pathModel} ({pathYear})
                    </span>
                  </div>
                  <span className="text-[#888888] text-[11px]">
                    Direct Price & Model Num Access
                  </span>
                </div>

                <div className="divide-y divide-[#1F1F1F]">
                  {/* Spare Parts Rows */}
                  {(pathItemFilter === 'all' || pathItemFilter === 'parts') &&
                    pathPartsList.map((part) => {
                      const modelNum = generatePartModelNumber(part, {
                        vehicleType: pathVehicleType,
                        brand: pathBrand,
                        model: pathModel,
                        year: pathYear,
                        segment: pathSegment,
                      });
                      const price = getPartPriceForPath(part, pathSegment);
                      const isEditing = editingPathItemId === part.id;

                      return (
                        <div
                          key={part.id}
                          className="p-3.5 hover:bg-[#141414] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 bg-[#21160A] border border-[#FF7A00]/40 text-[#FF7A00] font-mono-tech text-[10px] font-bold">
                                📦 {part.category}
                              </span>
                              <strong className="text-white font-semibold text-sm truncate">
                                {part.name}
                              </strong>
                              {part.specificModel && (
                                <span className="px-1.5 py-0.5 bg-[#1F2913] text-[#A3E635] text-[10px] font-mono-tech">
                                  Custom Override
                                </span>
                              )}
                            </div>
                            <p className="text-[#888888] text-[11px] line-clamp-1">{part.description}</p>
                          </div>

                          {/* Model Number of Part & Price Details */}
                          <div className="flex items-center gap-4 shrink-0">
                            {/* Part Model Number */}
                            <div className="text-right">
                              <span className="block text-[10px] font-mono-tech text-[#666666] uppercase">
                                Part Model Num / SKU
                              </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editModelNumDraft}
                                  onChange={(e) => setEditModelNumDraft(e.target.value)}
                                  className="bg-[#1C1C1C] border border-[#FF7A00] text-white px-2 py-1 text-xs font-mono-tech w-36 outline-none"
                                />
                              ) : (
                                <span className="font-mono-tech text-white bg-[#1A1A1A] border border-[#333333] px-2 py-0.5 text-xs block">
                                  {modelNum}
                                </span>
                              )}
                            </div>

                            {/* Price */}
                            <div className="text-right min-w-[90px]">
                              <span className="block text-[10px] font-mono-tech text-[#666666] uppercase">
                                Price
                              </span>
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={editPriceDraft}
                                  onChange={(e) => setEditPriceDraft(Number(e.target.value))}
                                  className="bg-[#1C1C1C] border border-[#FF7A00] text-[#FF7A00] font-bold px-2 py-1 text-xs font-mono-tech w-24 outline-none"
                                />
                              ) : (
                                <strong className="font-mono-tech text-sm font-bold text-[#FF7A00] block">
                                  {formatINR(price)}
                                </strong>
                              )}
                            </div>

                            {/* Actions: Edit & Remove */}
                            <div className="flex items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineEdit(part.id, 'part')}
                                    className="px-2.5 py-1 bg-[#A3E635] hover:bg-[#8fd128] text-black font-bold text-xs cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPathItemId(null)}
                                    className="px-2 py-1 bg-[#262626] text-[#CCCCCC] hover:text-white text-xs cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPathItemId(part.id);
                                      setEditModelNumDraft(part.partNumberPattern || modelNum);
                                      setEditPriceDraft(price);
                                    }}
                                    className="p-1.5 bg-[#1C1C1C] hover:bg-[#282828] border border-[#333333] text-[#AAAAAA] hover:text-white cursor-pointer"
                                    title="Edit Part Model Number or Price"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePart(part.id)}
                                    className="p-1.5 bg-[#201010] hover:bg-[#301515] border border-[#441818] text-[#FF6B6B] hover:text-white cursor-pointer"
                                    title="Remove this spare part from catalog"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {/* Services Rows */}
                  {(pathItemFilter === 'all' || pathItemFilter === 'services') &&
                    pathServicesList.map((service) => {
                      const serviceModelNum = service.serviceCode || `SRV-${service.category.substring(0,3).toUpperCase()}-${pathBrand.substring(0,3).toUpperCase()}-${String(pathYear).slice(-2)}`;
                      const price = getServicePriceForPath(service, pathSegment);
                      const isEditing = editingPathItemId === service.id;

                      return (
                        <div
                          key={service.id}
                          className="p-3.5 hover:bg-[#141414] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs bg-[#0F140D]/30"
                        >
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 bg-[#17240E] border border-[#A3E635]/40 text-[#A3E635] font-mono-tech text-[10px] font-bold">
                                🔧 {service.category}
                              </span>
                              <strong className="text-white font-semibold text-sm truncate">
                                {service.name}
                              </strong>
                              <span className="text-[#888888] font-mono-tech text-[10px]">
                                ({service.laborHours}h labor)
                              </span>
                            </div>
                            <p className="text-[#888888] text-[11px] line-clamp-1">{service.description}</p>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            {/* Service Code / SKU */}
                            <div className="text-right">
                              <span className="block text-[10px] font-mono-tech text-[#666666] uppercase">
                                Service SKU
                              </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editModelNumDraft}
                                  onChange={(e) => setEditModelNumDraft(e.target.value)}
                                  className="bg-[#1C1C1C] border border-[#A3E635] text-white px-2 py-1 text-xs font-mono-tech w-36 outline-none"
                                />
                              ) : (
                                <span className="font-mono-tech text-white bg-[#1A1A1A] border border-[#333333] px-2 py-0.5 text-xs block">
                                  {serviceModelNum}
                                </span>
                              )}
                            </div>

                            {/* Price */}
                            <div className="text-right min-w-[90px]">
                              <span className="block text-[10px] font-mono-tech text-[#666666] uppercase">
                                Price
                              </span>
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={editPriceDraft}
                                  onChange={(e) => setEditPriceDraft(Number(e.target.value))}
                                  className="bg-[#1C1C1C] border border-[#A3E635] text-[#A3E635] font-bold px-2 py-1 text-xs font-mono-tech w-24 outline-none"
                                />
                              ) : (
                                <strong className="font-mono-tech text-sm font-bold text-[#A3E635] block">
                                  {formatINR(price)}
                                </strong>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveInlineEdit(service.id, 'service')}
                                    className="px-2.5 py-1 bg-[#A3E635] hover:bg-[#8fd128] text-black font-bold text-xs cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingPathItemId(null)}
                                    className="px-2 py-1 bg-[#262626] text-[#CCCCCC] hover:text-white text-xs cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPathItemId(service.id);
                                      setEditModelNumDraft(service.serviceCode || serviceModelNum);
                                      setEditPriceDraft(price);
                                    }}
                                    className="p-1.5 bg-[#1C1C1C] hover:bg-[#282828] border border-[#333333] text-[#AAAAAA] hover:text-white cursor-pointer"
                                    title="Edit Service SKU or Price"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteService(service.id)}
                                    className="p-1.5 bg-[#201010] hover:bg-[#301515] border border-[#441818] text-[#FF6B6B] hover:text-white cursor-pointer"
                                    title="Remove this service from catalog"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  {pathPartsList.length === 0 && pathServicesList.length === 0 && (
                    <div className="p-8 text-center text-xs text-[#777777] space-y-2">
                      <p>No spares or services found along this path matching your search query.</p>
                      <p className="text-[11px] text-[#555555]">
                        Use the form above to add a new spare part or service directly to {pathBrand} {pathModel} ({pathYear}).
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 1: VEHICLE MODELS */}
          {/* ======================================================== */}
          {activeTab === 'vehicles' && (
            <div className="space-y-6">
              {/* Form: Add New Vehicle */}
              <form
                onSubmit={handleAddVehicle}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#FF7A00] flex items-center gap-1.5">
                    <Plus size={14} /> Add Brand, Model & Years to Catalog
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Instantly available in customer & agent estimator
                  </span>
                </div>

                {/* Vehicle Category Selector Toggle */}
                <div className="flex items-center gap-2.5 pt-1">
                  <span className="text-[11px] font-mono-tech text-[#888888] uppercase">Category:</span>
                  <div className="inline-flex border border-[#2B2B2B] p-0.5 bg-[#0A0A0A]">
                    <button
                      type="button"
                      onClick={() => {
                        setNewVehicleType('2-Wheeler');
                        setNewSegment('Commuter Bike');
                        if (newBrand === 'Kia') setNewBrand('Royal Enfield');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase flex items-center gap-1.5 cursor-pointer ${
                        newVehicleType === '2-Wheeler'
                          ? 'bg-[#FF7A00] text-black font-bold shadow-xs'
                          : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      <Bike size={14} />
                      <span>2-Wheeler (Bikes & Scooters)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewVehicleType('4-Wheeler');
                        setNewSegment('Midsize Premium');
                        if (newBrand === 'Royal Enfield') setNewBrand('Hyundai');
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase flex items-center gap-1.5 cursor-pointer ${
                        newVehicleType === '4-Wheeler'
                          ? 'bg-[#FF7A00] text-black font-bold shadow-xs'
                          : 'text-[#888888] hover:text-white'
                      }`}
                    >
                      <Car size={14} />
                      <span>4-Wheeler (Cars & SUVs)</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  {/* Brand Selector or Custom Brand */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Brand
                    </label>
                    <select
                      value={newBrand}
                      onChange={(e) => setNewBrand(e.target.value)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      {existingBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="__NEW__">+ Enter New Brand Name...</option>
                    </select>
                    {newBrand === '__NEW__' && (
                      <input
                        required
                        type="text"
                        value={customBrandInput}
                        onChange={(e) => setCustomBrandInput(e.target.value)}
                        placeholder="e.g. Kia, Skoda, Volvo"
                        className="mt-1.5 w-full bg-[#0A0A0A] border border-[#FF7A00] text-white p-2 outline-none"
                      />
                    )}
                  </div>

                  {/* Model */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Model Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      placeholder={newVehicleType === '2-Wheeler' ? 'e.g. Hunter 350 / Activa 6G' : 'e.g. Seltos / Sonet'}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Years */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Available Years (comma-separated)
                    </label>
                    <input
                      required
                      type="text"
                      value={newYears}
                      onChange={(e) => setNewYears(e.target.value)}
                      placeholder="2020, 2021, 2022, 2023, 2024"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  {/* Segment */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Segment Multiplier
                    </label>
                    <select
                      value={newSegment}
                      onChange={(e) => setNewSegment(e.target.value as VehicleSegment)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      {newVehicleType === '2-Wheeler' ? (
                        <>
                          <option value="Commuter Bike">Commuter Bike (e.g. Splendor, Shine, Pulsar 125)</option>
                          <option value="Scooter / Moped">Scooter / Moped (e.g. Activa, Jupiter, Access, Ather, Ola)</option>
                          <option value="Sports & Tourer">Sports & Tourer (e.g. KTM Duke, Yamaha MT-15 / R15)</option>
                          <option value="Premium Cruiser">Premium Cruiser (e.g. Royal Enfield Classic 350, Hunter)</option>
                        </>
                      ) : (
                        <>
                          <option value="Compact Standard">Compact Standard (e.g. Swift, i20, Baleno)</option>
                          <option value="Midsize Premium">Midsize Premium (e.g. Creta, City, Seltos)</option>
                          <option value="Rugged SUV">Rugged SUV (e.g. Thar, Scorpio-N, Fortuner)</option>
                          <option value="Luxury European">Luxury European (e.g. BMW, Mercedes, Audi)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="w-1/2 max-w-xs">
                    <label className="block text-[10px] font-mono-tech text-[#777777] mb-1">
                      Default Plate Prefix (e.g. KA 01 KS)
                    </label>
                    <input
                      type="text"
                      value={newRegPrefix}
                      onChange={(e) => setNewRegPrefix(e.target.value)}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white px-2 py-1 text-xs outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Vehicle Model
                  </button>
                </div>
              </form>

              {/* Existing Vehicles Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Vehicle Catalog</span>
                  <span className="text-[#888888]">{filteredVehicles.length} Models registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredVehicles.map((vm) => (
                    <div
                      key={`${vm.brand}-${vm.model}`}
                      className="p-3 flex items-center justify-between hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-semibold">
                            {vm.brand} {vm.model}
                          </strong>
                          <span
                            className={`px-2 py-0.5 text-[9px] font-mono-tech uppercase ${
                              vm.segment === 'Luxury European'
                                ? 'bg-[#291B0F] text-[#FF9E00]'
                                : vm.segment === 'Rugged SUV'
                                ? 'bg-[#192211] text-[#A3E635]'
                                : vm.segment === 'Midsize Premium'
                                ? 'bg-[#151D29] text-[#60A5FA]'
                                : 'bg-[#1F1F1F] text-[#CCCCCC]'
                            }`}
                          >
                            {vm.segment}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-tech text-[#777777]">
                          Years: {vm.years.join(', ')} · Prefix: {vm.defaultRegPrefix}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteVehicle(vm.model, vm.brand)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer"
                        title="Delete vehicle model"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 2: SPARE PARTS */}
          {/* ======================================================== */}
          {activeTab === 'parts' && (
            <div className="space-y-6">
              {/* Form: Add New Spare Part */}
              <form
                onSubmit={handleAddPart}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#FF7A00] flex items-center gap-1.5">
                    <Plus size={14} /> Add OEM Spare Part & Pricing By Segment
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Prices automatically calibrate to chosen vehicle
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Part Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newPartName}
                      onChange={(e) => setNewPartName(e.target.value)}
                      placeholder="e.g. Front Ventilated Brake Rotors (Pair)"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Category
                    </label>
                    <select
                      value={newPartCategory}
                      onChange={(e) => setNewPartCategory(e.target.value as CatalogPart['category'])}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    >
                      <option value="Braking">Braking</option>
                      <option value="Filters">Filters</option>
                      <option value="Fluids & Lubricants">Fluids & Lubricants</option>
                      <option value="Engine & Cooling">Engine & Cooling</option>
                      <option value="Electrical">Electrical</option>
                      <option value="Wipers & Exterior">Wipers & Exterior</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      OEM Part Code Pattern
                    </label>
                    <input
                      type="text"
                      value={newPartNumber}
                      onChange={(e) => setNewPartNumber(e.target.value)}
                      placeholder="e.g. BRK-ROTOR-SPEC"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#FF7A00]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono-tech text-[#888888]">
                    Description & Technical Specifications
                  </label>
                  <input
                    type="text"
                    value={newPartDesc}
                    onChange={(e) => setNewPartDesc(e.target.value)}
                    placeholder="e.g. High-carbon vented metallurgy with anti-rust coating and balanced runout."
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 text-xs outline-none focus:border-[#FF7A00]"
                  />
                </div>

                {/* Pricing by Vehicle Segment */}
                <div className="pt-2">
                  <span className="block text-[11px] font-mono-tech text-[#A3E635] uppercase mb-2">
                    Segment Pricing (INR ₹)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Compact Standard ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceCompact}
                        onChange={(e) => setPartPriceCompact(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Midsize Premium ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceMidsize}
                        onChange={(e) => setPartPriceMidsize(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Rugged SUV ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceSUV}
                        onChange={(e) => setPartPriceSUV(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Luxury European ₹
                      </label>
                      <input
                        type="number"
                        value={partPriceLuxury}
                        onChange={(e) => setPartPriceLuxury(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Spare Part to Matrix
                  </button>
                </div>
              </form>

              {/* Parts Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Spare Parts</span>
                  <span className="text-[#888888]">{filteredParts.length} Parts registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredParts.map((part) => (
                    <div
                      key={part.id}
                      className="p-3 flex items-start justify-between gap-3 hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-medium">{part.name}</strong>
                          <span className="text-[10px] font-mono-tech text-[#FF7A00]">
                            [{part.category}]
                          </span>
                          <span className="text-[10px] font-mono-tech text-[#666666]">
                            OEM {part.partNumberPattern}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] leading-tight">{part.description}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono-tech pt-1">
                          <span className="text-[#AAAAAA]">
                            Compact: {formatINR(part.pricesBySegment['Compact Standard'])}
                          </span>
                          <span className="text-[#60A5FA]">
                            Midsize: {formatINR(part.pricesBySegment['Midsize Premium'])}
                          </span>
                          <span className="text-[#A3E635]">
                            SUV: {formatINR(part.pricesBySegment['Rugged SUV'])}
                          </span>
                          <span className="text-[#FF9E00]">
                            Luxury: {formatINR(part.pricesBySegment['Luxury European'])}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeletePart(part.id)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer shrink-0"
                        title="Delete part"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 3: TECHNICAL SERVICES */}
          {/* ======================================================== */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              {/* Form: Add New Service */}
              <form
                onSubmit={handleAddService}
                className="p-4 sm:p-5 bg-[#111111] border border-[#262626] space-y-4"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#1E1E1E]">
                  <strong className="text-xs uppercase font-mono-tech text-[#A3E635] flex items-center gap-1.5">
                    <Plus size={14} /> Add Technical Service & Labor Pricing
                  </strong>
                  <span className="text-[10px] font-mono-tech text-[#666666]">
                    Configures labor hours & segment pricing
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Service Name
                    </label>
                    <input
                      required
                      type="text"
                      value={newServiceName}
                      onChange={(e) => setNewServiceName(e.target.value)}
                      placeholder="e.g. Throttle Body & Intake Decarbonization"
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#A3E635]"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Category
                    </label>
                    <select
                      value={newServiceCategory}
                      onChange={(e) =>
                        setNewServiceCategory(e.target.value as CatalogService['category'])
                      }
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none focus:border-[#A3E635]"
                    >
                      <option value="Scheduled Maintenance">Scheduled Maintenance</option>
                      <option value="Diagnostic & Inspection">Diagnostic & Inspection</option>
                      <option value="Braking & Suspension">Braking & Suspension</option>
                      <option value="Detailing & Wash">Detailing & Wash</option>
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-mono-tech text-[#888888] mb-1">
                      Labor Duration (Hours)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={newLaborHours}
                      onChange={(e) => setNewLaborHours(Number(e.target.value))}
                      className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 outline-none font-mono-tech"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono-tech text-[#888888]">
                    Description & Technician Scope
                  </label>
                  <input
                    type="text"
                    value={newServiceDesc}
                    onChange={(e) => setNewServiceDesc(e.target.value)}
                    placeholder="e.g. Ultrasonic valve and intake manifold cleaning with air-fuel adaptation reset."
                    className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 text-xs outline-none focus:border-[#A3E635]"
                  />
                </div>

                {/* Service Pricing by Segment */}
                <div className="pt-2">
                  <span className="block text-[11px] font-mono-tech text-[#A3E635] uppercase mb-2">
                    Labor Price By Segment (INR ₹)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Compact Standard ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceCompact}
                        onChange={(e) => setServPriceCompact(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Midsize Premium ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceMidsize}
                        onChange={(e) => setServPriceMidsize(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Rugged SUV ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceSUV}
                        onChange={(e) => setServPriceSUV(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#888888] font-mono-tech">
                        Luxury European ₹
                      </label>
                      <input
                        type="number"
                        value={servPriceLuxury}
                        onChange={(e) => setServPriceLuxury(Number(e.target.value))}
                        className="w-full bg-[#0A0A0A] border border-[#2B2B2B] text-white p-2 font-mono-tech text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#A3E635] hover:bg-[#8CD323] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
                  >
                    + Save Service to Catalog
                  </button>
                </div>
              </form>

              {/* Services Table */}
              <div className="border border-[#222222] bg-[#0E0E0E] overflow-hidden">
                <div className="p-3 bg-[#141414] border-b border-[#222222] flex items-center justify-between text-xs font-mono-tech">
                  <span className="text-[#CCCCCC] uppercase">Active Labor Services</span>
                  <span className="text-[#888888]">{filteredServices.length} Services registered</span>
                </div>

                <div className="divide-y divide-[#1A1A1A] max-h-80 overflow-y-auto">
                  {filteredServices.map((serv) => (
                    <div
                      key={serv.id}
                      className="p-3 flex items-start justify-between gap-3 hover:bg-[#121212] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <strong className="text-white text-xs font-medium">{serv.name}</strong>
                          <span className="text-[10px] font-mono-tech text-[#A3E635]">
                            [{serv.category}]
                          </span>
                          <span className="text-[10px] font-mono-tech text-[#666666]">
                            {serv.laborHours}h labor
                          </span>
                        </div>
                        <p className="text-[11px] text-[#888888] leading-tight">{serv.description}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] font-mono-tech pt-1">
                          <span className="text-[#AAAAAA]">
                            Compact: {formatINR(serv.pricesBySegment['Compact Standard'])}
                          </span>
                          <span className="text-[#60A5FA]">
                            Midsize: {formatINR(serv.pricesBySegment['Midsize Premium'])}
                          </span>
                          <span className="text-[#A3E635]">
                            SUV: {formatINR(serv.pricesBySegment['Rugged SUV'])}
                          </span>
                          <span className="text-[#FF9E00]">
                            Luxury: {formatINR(serv.pricesBySegment['Luxury European'])}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteService(serv.id)}
                        className="p-1.5 text-[#555555] hover:text-[#FF4444] cursor-pointer shrink-0"
                        title="Delete service"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 4: EXCEL / CSV BULK IMPORT & EXPORT */}
          {/* ======================================================== */}
          {activeTab === 'excel-csv' && (
            <div className="space-y-6">
              {/* Header explanation */}
              <div className="p-5 bg-[#111111] border border-[#2B2B2B] space-y-2">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet size={18} className="text-[#A3E635]" />
                  <h3 className="font-display text-lg font-bold text-white uppercase">
                    Bulk Catalog Management via Excel / CSV
                  </h3>
                </div>
                <p className="text-xs text-[#999999] leading-relaxed">
                  You can manage your entire database of vehicle brands, models, spare parts, and labor prices using Microsoft Excel or Google Sheets. Download our pre-formatted templates, populate or edit your data in Excel, save as <code className="text-[#A3E635]">.csv</code>, and upload here to import hundreds of items at once.
                </p>
              </div>

              {/* Step 1: Download Templates */}
              <div className="p-5 bg-[#141414] border border-[#262626] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#FF7A00] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Download size={14} /> STEP 1: DOWNLOAD PRE-FORMATTED EXCEL / CSV TEMPLATES
                  </span>
                  <span className="text-[10px] font-mono-tech text-[#888888]">
                    Ready to open in Microsoft Excel or Google Sheets
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('vehicles')}
                    className="p-3.5 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#FF7A00] text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white group-hover:text-[#FF7A00]">
                      <span className="flex items-center gap-2">
                        <Car size={14} className="text-[#FF7A00]" />
                        <span>Vehicles & Brands</span>
                      </span>
                      <Download size={13} />
                    </div>
                    <span className="text-[11px] text-[#888888] block mt-1">
                      Columns: Brand, Model, VehicleType, Segment, Years, RegPrefix
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('parts')}
                    className="p-3.5 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#A3E635] text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white group-hover:text-[#A3E635]">
                      <span className="flex items-center gap-2">
                        <Layers size={14} className="text-[#A3E635]" />
                        <span>Spare Parts & Prices</span>
                      </span>
                      <Download size={13} />
                    </div>
                    <span className="text-[11px] text-[#888888] block mt-1">
                      Columns: PartName, Category, PartNumber, Description, Segment Prices
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadTemplate('services')}
                    className="p-3.5 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#60A5FA] text-left transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white group-hover:text-[#60A5FA]">
                      <span className="flex items-center gap-2">
                        <Wrench size={14} className="text-[#60A5FA]" />
                        <span>Services & Labor</span>
                      </span>
                      <Download size={13} />
                    </div>
                    <span className="text-[11px] text-[#888888] block mt-1">
                      Columns: ServiceName, Category, LaborHours, Description, Segment Prices
                    </span>
                  </button>
                </div>
              </div>

              {/* Step 2: Upload CSV */}
              <div className="p-5 bg-[#141414] border border-[#262626] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#A3E635] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Upload size={14} /> STEP 2: UPLOAD EDITED CSV FROM EXCEL
                  </span>
                  <span className="text-[10px] font-mono-tech text-[#888888]">
                    Save your Excel file as CSV (Comma delimited)
                  </span>
                </div>

                {/* Target Selector */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-mono-tech text-[#AAAAAA] uppercase">
                    Select Data Type to Import:
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setImportTarget('vehicles');
                        setParsedDataPreview(null);
                        setCsvFileName('');
                      }}
                      className={`p-2 text-xs font-semibold uppercase tracking-wider border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                        importTarget === 'vehicles'
                          ? 'bg-[#FF7A00] text-black border-[#FF7A00] font-bold'
                          : 'bg-[#181818] border-[#2A2A2A] text-[#888888] hover:text-white'
                      }`}
                    >
                      <Car size={13} />
                      <span>Vehicles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportTarget('parts');
                        setParsedDataPreview(null);
                        setCsvFileName('');
                      }}
                      className={`p-2 text-xs font-semibold uppercase tracking-wider border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                        importTarget === 'parts'
                          ? 'bg-[#FF7A00] text-black border-[#FF7A00] font-bold'
                          : 'bg-[#181818] border-[#2A2A2A] text-[#888888] hover:text-white'
                      }`}
                    >
                      <Layers size={13} />
                      <span>Spare Parts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImportTarget('services');
                        setParsedDataPreview(null);
                        setCsvFileName('');
                      }}
                      className={`p-2 text-xs font-semibold uppercase tracking-wider border cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                        importTarget === 'services'
                          ? 'bg-[#FF7A00] text-black border-[#FF7A00] font-bold'
                          : 'bg-[#181818] border-[#2A2A2A] text-[#888888] hover:text-white'
                      }`}
                    >
                      <Wrench size={13} />
                      <span>Services</span>
                    </button>
                  </div>
                </div>

                {/* File Upload Box */}
                <div className="p-4 bg-[#0E0E0E] border-2 border-dashed border-[#333333] hover:border-[#FF7A00] transition-colors rounded-xs text-center">
                  <input
                    type="file"
                    id="csv-file-input"
                    accept=".csv,text/csv"
                    onChange={handleCSVSelect}
                    className="hidden"
                  />
                  <label
                    htmlFor="csv-file-input"
                    className="cursor-pointer block space-y-2 py-3"
                  >
                    <FileSpreadsheet size={28} className="mx-auto text-[#A3E635]" />
                    <div className="text-xs text-white font-medium">
                      {csvFileName ? (
                        <span className="text-[#A3E635] font-semibold">{csvFileName} selected</span>
                      ) : (
                        <span>Click to browse and choose your exported <strong>.csv</strong> file</span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#777777] block font-mono-tech">
                      Supports comma-separated values exported from Excel, Sheets, or Numbers
                    </span>
                  </label>
                </div>

                {/* Preview and Confirm */}
                {parsedDataPreview && (
                  <div className="p-4 bg-[#111A0D] border border-[#2D451B] space-y-3">
                    {parsedDataPreview.error ? (
                      <div className="flex items-center gap-2 text-xs text-[#FF6B6B]">
                        <AlertCircle size={14} />
                        <span>{parsedDataPreview.error}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#A3E635] font-mono-tech font-bold flex items-center gap-1.5">
                            <CheckCircle2 size={14} />
                            <span>Ready to Import: {parsedDataPreview.validCount} valid {importTarget}</span>
                          </span>
                          <button
                            type="button"
                            onClick={handleApplyCSVImport}
                            className="px-4 py-2 bg-[#A3E635] hover:bg-[#8FD129] text-black font-display font-bold text-xs uppercase tracking-wider cursor-pointer shadow-md flex items-center gap-1.5"
                          >
                            <Check size={14} />
                            <span>Confirm & Import to Catalog</span>
                          </button>
                        </div>

                        {/* Quick preview of first 3 rows */}
                        <div className="p-2.5 bg-[#090D07] border border-[#223514] text-[11px] font-mono-tech text-[#CCCCCC] overflow-x-auto max-h-36">
                          <span className="text-[10px] text-[#777777] uppercase block mb-1">Preview of first rows:</span>
                          <ul className="space-y-1">
                            {parsedDataPreview.rows.slice(0, 4).map((row, idx) => (
                              <li key={idx} className="truncate">
                                • {importTarget === 'vehicles' ? `${row.brand} ${row.model} (${row.vehicleType} · ${row.segment})` : importTarget === 'parts' ? `${row.name} [${row.partNumberPattern}] - ₹${row.pricesBySegment['Compact Standard']}` : `${row.name} (${row.laborHours}h) - ₹${row.pricesBySegment['Compact Standard']}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Step 3: Export Existing Database to Excel */}
              <div className="p-5 bg-[#141414] border border-[#262626] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#60A5FA] font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Download size={14} /> STEP 3: EXPORT CURRENT LIVE CATALOG TO EXCEL (.CSV)
                  </span>
                  <span className="text-[10px] font-mono-tech text-[#888888]">
                    Backup or edit existing live data in Excel
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => handleExportActiveCatalog('vehicles')}
                    className="p-3 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#60A5FA] text-xs text-white text-left cursor-pointer flex items-center justify-between"
                  >
                    <span>Export {vehicleModels.length} Vehicles</span>
                    <Download size={13} className="text-[#60A5FA]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportActiveCatalog('parts')}
                    className="p-3 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#60A5FA] text-xs text-white text-left cursor-pointer flex items-center justify-between"
                  >
                    <span>Export {catalogParts.length} Spare Parts</span>
                    <Download size={13} className="text-[#60A5FA]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportActiveCatalog('services')}
                    className="p-3 bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#60A5FA] text-xs text-white text-left cursor-pointer flex items-center justify-between"
                  >
                    <span>Export {catalogServices.length} Services</span>
                    <Download size={13} className="text-[#60A5FA]" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 5: FIELD AGENTS & MOBILE WORKSHOP TECHNICIANS        */}
          {/* ======================================================== */}
          {activeTab === 'agents' && (
            <div className="space-y-6">
              {/* Form: Add New Field Technician */}
              <form onSubmit={handleAddAgent} className="p-5 bg-[#141414] border border-[#2B2B2B] space-y-4">
                <div className="flex items-center justify-between border-b border-[#222222] pb-3">
                  <div className="flex items-center gap-2">
                    <UserCheck size={16} className="text-[#A3E635]" />
                    <h3 className="font-display text-sm font-bold uppercase text-white tracking-wide">
                      Register New Field Technician / Service Lead
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono-tech text-[#888888]">
                    Auto-authorizes technician login & dispatch queue
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Full Name *
                    </label>
                    <input
                      required
                      value={newAgentName}
                      onChange={(e) => setNewAgentName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Staff ID / Login Code *
                    </label>
                    <input
                      required
                      value={newAgentStaffId}
                      onChange={(e) => setNewAgentStaffId(e.target.value)}
                      placeholder="e.g. MP-3050"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs font-mono-tech uppercase outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Security PIN / Password *
                    </label>
                    <input
                      required
                      type="password"
                      value={newAgentPin}
                      onChange={(e) => setNewAgentPin(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs font-mono-tech outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Mobile Phone Number
                    </label>
                    <input
                      type="tel"
                      value={newAgentPhone}
                      onChange={(e) => setNewAgentPhone(e.target.value)}
                      placeholder="+91 98450 11223"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs font-mono-tech outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Internal Email / Login Username
                    </label>
                    <input
                      type="email"
                      value={newAgentEmail}
                      onChange={(e) => setNewAgentEmail(e.target.value)}
                      placeholder="ramesh.k@mechapro.internal"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Technical Role / Specialization
                    </label>
                    <input
                      value={newAgentRole}
                      onChange={(e) => setNewAgentRole(e.target.value)}
                      placeholder="e.g. Master Diagnostics Lead"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Assigned Mobile Bay Unit
                    </label>
                    <input
                      value={newAgentBay}
                      onChange={(e) => setNewAgentBay(e.target.value)}
                      placeholder="Van Unit 08 · Electronic City Mobile Bay"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Assigned City Dispatch Hub
                    </label>
                    <input
                      value={newAgentHub}
                      onChange={(e) => setNewAgentHub(e.target.value)}
                      placeholder="Electronic City & Sarjapur Hub"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono-tech text-[#888888] uppercase mb-1">
                      Certifications (Comma separated)
                    </label>
                    <input
                      value={newAgentCerts}
                      onChange={(e) => setNewAgentCerts(e.target.value)}
                      placeholder="ASE Master Automobile Technician, Bosch Level 3"
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#FF7A00] text-white px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-[#222222]">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#A3E635] hover:bg-[#8FD129] text-black font-display font-bold text-xs uppercase tracking-wider cursor-pointer shadow-md flex items-center gap-2"
                  >
                    <Plus size={15} />
                    <span>Register Field Technician to Roster</span>
                  </button>
                </div>
              </form>

              {/* Roster Table: Active Field Technicians */}
              <div className="p-5 bg-[#141414] border border-[#262626] space-y-3">
                <div className="flex items-center justify-between border-b border-[#222222] pb-3">
                  <div>
                    <h3 className="font-display text-sm font-bold uppercase text-white tracking-wide">
                      Active Field Technicians & Mobile Bays ({agents.length})
                    </h3>
                    <p className="text-[11px] text-[#888888] mt-0.5">
                      Staff members authorized to log in via Employee Portal and access assigned jobs.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 bg-[#10170A] border border-[#273B17] text-[10px] font-mono-tech text-[#A3E635]">
                    Role-Based Access Controlled
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                  {agents.map((agent) => (
                    <div
                      key={agent.staffId}
                      className="p-4 bg-[#0F0F0F] border border-[#262626] hover:border-[#383838] transition-colors flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <img
                          src={agent.avatarUrl || AGENT_AVATAR_PATH}
                          alt={agent.name}
                          className="w-10 h-10 rounded-full object-cover border border-[#A3E635] shrink-0"
                        />
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <strong className="text-white text-xs font-semibold">{agent.name}</strong>
                            <span className="font-mono-tech text-[10px] text-[#A3E635] bg-[#16220E] px-1.5 py-0.2 border border-[#2B4019]">
                              #{agent.staffId}
                            </span>
                            <span className="text-[9px] font-mono-tech px-1.5 py-0.2 bg-[#1B1B1B] text-[#AAAAAA] uppercase">
                              {agent.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#FF7A00] font-mono-tech">{agent.role}</div>
                          <div className="text-[11px] text-[#888888] flex items-center gap-2 pt-0.5">
                            <span className="flex items-center gap-1">
                              <MapPin size={11} className="text-[#666666]" />
                              {agent.bay_unit} · {agent.assigned_hub}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#777777] font-mono-tech flex items-center gap-3 pt-0.5">
                            <span>Phone: {agent.phone}</span>
                            <span>Login: {agent.email}</span>
                          </div>
                          {agent.certifications && agent.certifications.length > 0 && (
                            <div className="text-[10px] text-[#A0A0A0] pt-1">
                              {agent.certifications.join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAgent(agent.staffId)}
                        className="p-1.5 text-[#666666] hover:text-[#FF5555] transition-colors cursor-pointer shrink-0"
                        title={`Remove technician ${agent.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TAB 5: CODE STRUCTURE & DEVELOPER GUIDE */}
          {/* ======================================================== */}
          {activeTab === 'code-guide' && (
            <div className="space-y-5 text-xs text-[#CCCCCC] bg-[#101010] p-5 border border-[#222222]">
              <div className="flex items-center justify-between pb-3 border-b border-[#222222]">
                <div>
                  <h3 className="font-display text-lg font-bold text-white uppercase">
                    Codebase Integration: src/data/vehicleCatalog.ts
                  </h3>
                  <p className="text-xs text-[#888888]">
                    How the TypeScript data model works and how to add entries permanently to git.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyCodeToClipboard}
                  className="px-3 py-1.5 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-mono-tech text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCode ? 'Copied Snippet!' : 'Copy Example Code'}</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    1. Architecture Overview
                  </strong>
                  <p className="text-[#999999] leading-relaxed">
                    Vehicles are classified into 4 engineering segments:
                    <br />
                    <span className="font-mono-tech text-[#A3E635]">• Compact Standard</span> (Swift, Baleno, Nexon, Venue)
                    <br />
                    <span className="font-mono-tech text-[#60A5FA]">• Midsize Premium</span> (Creta, Seltos, City, Virtus)
                    <br />
                    <span className="font-mono-tech text-[#A3E635]">• Rugged SUV</span> (Thar, Scorpio-N, XUV700, Fortuner, Safari)
                    <br />
                    <span className="font-mono-tech text-[#FF9E00]">• Luxury European</span> (BMW 3/5 Series, Mercedes C/E-Class, Audi A4/Q5)
                  </p>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    2. Adding a Vehicle Model in Code
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#A3E635] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> VEHICLE_MODELS array:
{
  brand: 'Kia',
  model: 'Seltos',
  years: [2020, 2021, 2022, 2023, 2024],
  segment: 'Midsize Premium',
  defaultRegPrefix: 'KA 01 KS',
},`}
                  </pre>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    3. Adding a Spare Part with Segment Pricing
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#FF7A00] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> CATALOG_PARTS array:
{
  id: 'part-spark-plugs',
  name: 'Laser Iridium Spark Plug Set (Pack of 4)',
  category: 'Engine & Cooling',
  partNumberPattern: 'IGN-PLUG-IRID',
  description: 'Fine-wire laser-welded iridium electrode providing optimal flame kernel.',
  pricesBySegment: {
    'Compact Standard': 1800,
    'Midsize Premium': 3200,
    'Rugged SUV': 3800,
    'Luxury European': 6400,
  },
},`}
                  </pre>
                </div>

                <div>
                  <strong className="text-white block font-mono-tech text-xs uppercase mb-1">
                    4. Adding a Technical Service
                  </strong>
                  <pre className="p-3 bg-[#080808] border border-[#222222] text-[11px] font-mono-tech text-[#CCCCCC] overflow-x-auto">
{`// Inside src/data/vehicleCatalog.ts -> CATALOG_SERVICES array:
{
  id: 'serv-radiator-flush',
  name: 'Closed-Loop Radiator Coolant Flush & Air Bleeding',
  category: 'Engine & Cooling',
  laborHours: 1.0,
  description: 'Vacuum filling and evacuation preventing airlocks in heater matrix.',
  pricesBySegment: {
    'Compact Standard': 1600,
    'Midsize Premium': 2400,
    'Rugged SUV': 2900,
    'Luxury European': 4200,
  },
},`}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="pt-3 border-t border-[#222222] flex items-center justify-between shrink-0">
          <span className="font-mono-tech text-[10px] text-[#666666]">
            All changes persist in browser storage and apply across customer bookings & agent job sheets.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-[#FF7A00] hover:bg-[#E66E00] text-black font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
