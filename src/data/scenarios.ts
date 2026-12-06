import { NoiseProfileId } from '../types/vaniops';

export const AVATAR_OPS_MANAGER = '/src/assets/images/avatar_ops_manager_1796522699866.jpg';
export const AVATAR_FIELD_OPERATOR = '/src/assets/images/avatar_field_operator_1796522700626.jpg';

export interface NoiseProfileOption {
  id: NoiseProfileId;
  label: string;
  baselineDb: number;
  snrLabel: string;
  description: string;
}

export const NOISE_PROFILES: NoiseProfileOption[] = [
  {
    id: 'quiet',
    label: 'Quiet Depot',
    baselineDb: 38,
    snrLabel: '24 dB SNR',
    description: 'Clean back-office microphone input without ambient noise injection.',
  },
  {
    id: 'warehouse_forklift',
    label: 'Warehouse Forklift',
    baselineDb: 74,
    snrLabel: '9 dB SNR',
    description: 'Simulates hydraulic hum and periodic reversing beep in Jaipur Bay A2.',
  },
  {
    id: 'mandi_crowd',
    label: 'Mandi Auction Floor',
    baselineDb: 79,
    snrLabel: '6 dB SNR',
    description: 'Simulates overlapping trader chatter and high mid-frequency ambient floor.',
  },
  {
    id: 'loading_bay',
    label: 'Loading Bay Diesel',
    baselineDb: 71,
    snrLabel: '11 dB SNR',
    description: 'Simulates low-frequency truck idle rumble during dispatch loading.',
  },
];

export interface FieldScenario {
  id: string;
  title: string;
  language: string;
  capabilityDemonstrated: string;
  recommendedNoise: NoiseProfileId;
  utterance: string;
  followUpUtterance?: string;
  followUpLabel?: string;
}

export const FIELD_SCENARIOS: FieldScenario[] = [
  {
    id: 'hinglish_correction',
    title: 'Hinglish Dispatch + Mid-Sentence Correction',
    language: 'Hinglish',
    capabilityDemonstrated: 'Mid-sentence correction, multi-SKU staging & spoken read-back',
    recommendedNoise: 'warehouse_forklift',
    utterance:
      'Arre bhaiya, Ramesh Traders Jaipur ko 50 bori Basmati chawal bhej do... nahi ruko, 50 nahi 20 bori karo aur 5 dabba sarson tel bhi add kar do, udhaar khata mein daal dena.',
    followUpUtterance: 'Haan bilkul sahi hai, confirm karke ERP mein post kar do.',
    followUpLabel: 'Confirm Read-Back (Hinglish)',
  },
  {
    id: 'tanglish_hitl',
    title: 'Tanglish Credit Limit Exception (HITL)',
    language: 'Tanglish',
    capabilityDemonstrated: 'Credit limit policy guard & Ops Manager approval escalation',
    recommendedNoise: 'mandi_crowd',
    utterance:
      'Anna, Sri Murugan Textiles Coimbatore ku 160 meters Cotton Fabric credit la dispatch pannunga, invoice raise panni stock update pannunga.',
  },
  {
    id: 'gujarati_duplicate',
    title: 'Duplicate Order Detection (Gujarati-English)',
    language: 'Gujarati-English',
    capabilityDemonstrated: 'Automated duplicate shipment guard against recent ledger vouchers',
    recommendedNoise: 'loading_bay',
    utterance:
      'Patel Agro Surat mate 20 dabba sarson tel dispatch kari do, khata ma entry mukjo.',
  },
  {
    id: 'hinglish_undo',
    title: 'Spoken Undo & Ledger Reversal',
    language: 'Hinglish',
    capabilityDemonstrated: 'Transaction safety — instant rollback of stock and party khata',
    recommendedNoise: 'quiet',
    utterance:
      'Arey galti ho gayi bhai, jo abhi last entry ki hai usko cancel karke stock wapas restore kar do.',
  },
];
