import type { Block } from './blocks';

export interface CampaignTemplate {
  key: string;
  name: string;
  subject: string;
  previewText: string;
  blocks: Block[];
}

/** Starter templates — branded block layouts with placeholder Swedish copy. */
export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    key: 'black_friday', name: 'Black Friday', subject: 'Black Friday hos Säkerhetab', previewText: 'Trygghet till kampanjpris – endast nu.',
    blocks: [
      { type: 'logo' },
      { type: 'heading', text: 'Black Friday – trygghet till kampanjpris' },
      { type: 'text', text: 'Skydda hem och verksamhet med måttbeställda fönstergaller i stål. Just nu med extra förmån.' },
      { type: 'discount' },
      { type: 'models', codes: ['A', 'B', 'C'] },
      { type: 'button', label: 'Konfigurera ditt galler', url: '{{site}}/konfigurator' },
      { type: 'footer' },
    ],
  },
  {
    key: 'jul', name: 'Jul/Nyår', subject: 'God jul från Säkerhetab', previewText: 'Trygghet inför helgerna.',
    blocks: [
      { type: 'logo' },
      { type: 'heading', text: 'God jul och gott nytt år!' },
      { type: 'text', text: 'Tack för i år. Inför helgerna – se till att hem och lokaler är trygga med måttbeställda galler.' },
      { type: 'button', label: 'Se våra modeller', url: '{{site}}/modeller' },
      { type: 'footer' },
    ],
  },
  {
    key: 'semester', name: 'Semester', subject: 'Res tryggt i sommar', previewText: 'Tomma hem lockar inbrott – skydda i tid.',
    blocks: [
      { type: 'logo' },
      { type: 'heading', text: 'Res tryggt – skydda hemmet i sommar' },
      { type: 'text', text: 'Under semestern står många hem tomma. Måttbeställda fönstergaller ger ett tydligt och effektivt skydd.' },
      { type: 'models', codes: ['A', 'B', 'C'] },
      { type: 'button', label: 'Konfigurera nu', url: '{{site}}/konfigurator' },
      { type: 'footer' },
    ],
  },
  {
    key: 'morkerinbrott', name: 'Mörkerinbrott', subject: 'Mörkare kvällar – fler inbrott', previewText: 'Skydda fönster och källare inför vintern.',
    blocks: [
      { type: 'logo' },
      { type: 'heading', text: 'Mörkret är här – inbrotten ökar' },
      { type: 'text', text: 'Statistiken visar fler inbrott när kvällarna blir mörka. Säkra utsatta fönster och källarutrymmen i tid.' },
      { type: 'button', label: 'Så skyddar du dig', url: '{{site}}/sa-fungerar-det' },
      { type: 'footer' },
    ],
  },
  {
    key: 'nyhet', name: 'Nyhet/produktlansering', subject: 'Nyhet från Säkerhetab', previewText: 'Något nytt – ta en titt.',
    blocks: [
      { type: 'logo' },
      { type: 'hero', imageUrl: '', alt: 'Nyhet' },
      { type: 'heading', text: 'Nyhet hos Säkerhetab' },
      { type: 'text', text: 'Beskriv nyheten här – ny modell, ny funktion eller förbättrad leverans.' },
      { type: 'button', label: 'Läs mer', url: '{{site}}/modeller' },
      { type: 'footer' },
    ],
  },
];

export function getTemplate(key: string): CampaignTemplate | undefined {
  return CAMPAIGN_TEMPLATES.find((t) => t.key === key);
}
