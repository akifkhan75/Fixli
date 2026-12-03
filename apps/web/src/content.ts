// What the website says. Everything here describes what the app does today (docs 01, 04, 10, 30);
// nothing is promised that the app does not do. Prices and fees are not quoted: they are set by
// each professional and shown in the app before anyone agrees.
import type { LucideIcon } from 'lucide-react'
import { Zap, Wind, Hammer, Camera, Sparkles, Leaf, Wrench, Truck, Lock, Laptop, Car, HeartPulse, Droplets, Flame, PaintRoller, Building2, Cctv, Plug, Home } from 'lucide-react'

export interface Category { name: string; icon: LucideIcon; examples: string }
export const CATEGORIES: Category[] = [
  { name: 'Electrical', icon: Zap, examples: 'Wiring and faults, switches and sockets, fans and lights' },
  { name: 'Plumbing', icon: Droplets, examples: 'Leaks, taps, blocked drains, water tanks' },
  { name: 'AC and cooling', icon: Wind, examples: 'AC servicing, repair, gas refill, installation' },
  { name: 'Gas services', icon: Flame, examples: 'Stove and hob repair, gas pipelines' },
  { name: 'Appliance repair', icon: Plug, examples: 'Fridge, washing machine, oven and stove' },
  { name: 'Carpentry', icon: Hammer, examples: 'Doors and windows, furniture repair, custom woodwork' },
  { name: 'Cleaning', icon: Sparkles, examples: 'Deep home cleaning, sofa and carpet, water tank' },
  { name: 'Painting and finishing', icon: PaintRoller, examples: 'Walls, flooring, tiles, marble polishing' },
  { name: 'Construction', icon: Building2, examples: 'Masonry, grey structure, full house construction' },
  { name: 'Installation', icon: Wrench, examples: 'AC, TV mounting, fans and lights, general fitting' },
  { name: 'CCTV and security', icon: Cctv, examples: 'Camera installation, intercom and alarms' },
  { name: 'Locksmith', icon: Lock, examples: 'Open a locked door, replace a lock' },
  { name: 'Generator and UPS', icon: Zap, examples: 'Generator service, UPS and inverter repair' },
  { name: 'IT support', icon: Laptop, examples: 'Computer and laptop repair, networking and WiFi' },
  { name: 'Automotive', icon: Car, examples: 'Mechanic visit, battery, tyres and punctures' },
  { name: 'Movers', icon: Truck, examples: 'House and office shifting, labour and loading' },
  { name: 'Gardening', icon: Leaf, examples: 'Lawn mowing, tree and hedge cutting, planting' },
  { name: 'Healthcare at home', icon: HeartPulse, examples: 'Attendant and elderly care, physiotherapy' },
  { name: 'General handyman', icon: Home, examples: 'Small repairs, furniture assembly' },
  { name: 'Photo or voice, not forms', icon: Camera, examples: 'Describe the problem by photo, voice note or text' },
]

export const FAQ: { q: string; a: string }[] = [
  { q: 'Is Fixli available yet?', a: 'The app is coming soon to the App Store and Google Play. This site will link to both as soon as they are live.' },
  { q: 'How much does it cost to use?', a: 'Asking for prices is free and nothing is charged until you agree on one. Each professional sets their own price, and you see it in the app before you decide.' },
  { q: 'How do I pay for a repair?', a: 'For a repair or visit, you pay the agreed price to the professional, in cash, and confirm it in the app. Fixli does not take card payments for repairs.' },
  { q: 'How are bigger projects paid?', a: 'Larger work is split into stages. You pay stage by stage: directly to the professional after you approve each stage, or, where card payments are switched on, by card before a stage starts. Fixli holds a card payment and releases it to the professional when you approve the stage.' },
  { q: 'What if the work is not right?', a: 'Tell us in the app. You can raise a problem with a job or a project stage, and our team looks at the messages, photos and timeline from both sides before deciding. You can appeal a decision once.' },
  { q: 'How are professionals checked?', a: 'Our team reviews each professional’s ID and a selfie before they can receive jobs. Where a service needs a licence or insurance, that document is checked too. Reviews come only from people who actually booked them.' },
  { q: 'What happens in an emergency?', a: 'The SOS button shows your local emergency numbers and, for urgent home problems such as a gas or water leak, alerts the nearest professional first. If anyone is in danger, always call emergency services yourself.' },
  { q: 'Which languages does it support?', a: 'English, Urdu and Arabic in the app. This site’s legal pages are also available in Urdu.' },
  { q: 'I am a professional. How do I join?', a: 'Download the app, choose the professional account, add your services and area, and upload your documents. Our team reviews them, and you can take jobs once you are approved.' },
  { q: 'How do I delete my account?', a: 'Open Account, then Security, then Delete account in the app. The page “Delete your account” explains what is deleted and what is kept.' },
]
