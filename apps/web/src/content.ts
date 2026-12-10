// What the website says. Everything here describes what the app does today (docs 01, 04, 10, 30);
// nothing is promised that the app does not do. Prices and fees are not quoted: they are set by
// each professional and shown in the app before anyone agrees.
import type { LucideIcon } from 'lucide-react'
import { Zap, Wind, Hammer, Camera, Sparkles, Leaf, Wrench, Truck, Lock, Laptop, Car, HeartPulse, Droplets, Flame, PaintRoller, Building2, Cctv, Plug, Home } from 'lucide-react'

export interface Category {
  name: string
  icon: LucideIcon
  examples: string
  detail: string
  group: 'Home essentials' | 'Build & finish' | 'Specialist' | 'Everyday help'
}

export const CATEGORIES: Category[] = [
  { name: 'Electrical', icon: Zap, group: 'Home essentials', examples: 'Wiring and faults, switches and sockets, fans and lights', detail: 'From a dead socket to a full rewire. Send a photo of the board or the fault so the electrician arrives prepared.' },
  { name: 'Plumbing', icon: Droplets, group: 'Home essentials', examples: 'Leaks, taps, blocked drains, water tanks', detail: 'Stop a leak, clear a drain, fix a mixer or service a tank. Mark when it started so they bring the right parts.' },
  { name: 'AC and cooling', icon: Wind, group: 'Home essentials', examples: 'AC servicing, repair, gas refill, installation', detail: 'Servicing, gas refill, PCB faults and new installs. Add the tonnage and a photo of the outdoor unit if you can.' },
  { name: 'Gas services', icon: Flame, group: 'Home essentials', examples: 'Stove and hob repair, gas pipelines', detail: 'Stove and hob repair and pipeline work. For a smell of gas, use SOS and call emergency services if anyone is in danger.' },
  { name: 'Appliance repair', icon: Plug, group: 'Home essentials', examples: 'Fridge, washing machine, oven and stove', detail: 'Fridge, washer, oven and more. Say the brand and what happens when you turn it on.' },
  { name: 'Carpentry', icon: Hammer, group: 'Build & finish', examples: 'Doors and windows, furniture repair, custom woodwork', detail: 'Doors that stick, wardrobe fixes, shelves and custom pieces. Photos of the space help a lot.' },
  { name: 'Cleaning', icon: Sparkles, group: 'Everyday help', examples: 'Deep home cleaning, sofa and carpet, water tank', detail: 'Deep cleans, sofas and carpets, and water-tank cleaning. Say how many rooms and when you need them.' },
  { name: 'Painting and finishing', icon: PaintRoller, group: 'Build & finish', examples: 'Walls, flooring, tiles, marble polishing', detail: 'Interior paint, tiles, flooring and polish. For a full renovation, post it as a project with stages.' },
  { name: 'Construction', icon: Building2, group: 'Build & finish', examples: 'Masonry, grey structure, full house construction', detail: 'Masonry, grey structure and full builds. Use Projects so quotes and payments stay stage by stage.' },
  { name: 'Installation', icon: Wrench, group: 'Home essentials', examples: 'AC, TV mounting, fans and lights, general fitting', detail: 'Mount a TV, hang lights, fit an appliance. Add wall type and measurements when you can.' },
  { name: 'CCTV and security', icon: Cctv, group: 'Specialist', examples: 'Camera installation, intercom and alarms', detail: 'Cameras, intercoms and alarms for homes and shops. Sketch where you want coverage if you have one.' },
  { name: 'Locksmith', icon: Lock, group: 'Specialist', examples: 'Open a locked door, replace a lock', detail: 'Locked out, broken cylinder or a new lock. Say the lock type and whether anyone is inside.' },
  { name: 'Generator and UPS', icon: Zap, group: 'Specialist', examples: 'Generator service, UPS and inverter repair', detail: 'Generator service and UPS or inverter repair. Note the capacity and any error lights.' },
  { name: 'IT support', icon: Laptop, group: 'Specialist', examples: 'Computer and laptop repair, networking and WiFi', detail: 'Laptop repair, WiFi and small-office networking. Say the device and what went wrong.' },
  { name: 'Automotive', icon: Car, group: 'Everyday help', examples: 'Mechanic visit, battery, tyres and punctures', detail: 'A mechanic at your place for battery, puncture or a no-start. Share the make, model and location.' },
  { name: 'Movers', icon: Truck, group: 'Everyday help', examples: 'House and office shifting, labour and loading', detail: 'House or office moves with labour and loading. List floors, lift access and packing needs.' },
  { name: 'Gardening', icon: Leaf, group: 'Everyday help', examples: 'Lawn mowing, tree and hedge cutting, planting', detail: 'Lawn care, hedges, trees and planting. Approximate garden size helps prices stay accurate.' },
  { name: 'Healthcare at home', icon: HeartPulse, group: 'Specialist', examples: 'Attendant and elderly care, physiotherapy', detail: 'Attendant care and physiotherapy visits. Trova is not an emergency medical service.' },
  { name: 'General handyman', icon: Home, group: 'Everyday help', examples: 'Small repairs, furniture assembly', detail: 'Odd jobs and furniture assembly when you are not sure which trade to pick.' },
  { name: 'Photo or voice, not forms', icon: Camera, group: 'Everyday help', examples: 'Describe the problem by photo, voice note or text', detail: 'Not sure of the category? Describe it with a photo, voice note or a few words and the app suggests the right service.' },
]

export const SERVICE_GROUPS = ['Home essentials', 'Build & finish', 'Specialist', 'Everyday help'] as const

export const HOW_STEPS = [
  {
    title: 'Describe the job',
    text: 'Pick a service or describe the problem with a photo, voice note or a few words. Set your address and when you need help. Some services ask a short checklist so professionals arrive ready.',
    screen: 'request' as const,
  },
  {
    title: 'Compare prices',
    text: 'Nearby professionals send their price and how soon they can come, with rating, reviews and jobs completed. Nothing is charged until you choose one. Save favourites for next time.',
    screen: 'offers' as const,
  },
  {
    title: 'Follow the work',
    text: 'See them on the way, chat or call in the app, and share a photo if it helps. Both of you confirm when work starts and finishes, so there is always a clear timeline.',
    screen: 'tracking' as const,
  },
  {
    title: 'Pay and review',
    text: 'For a repair or visit, pay the agreed price in cash and confirm it in the app. Then leave a review — only people who booked can write one.',
    screen: 'chat' as const,
  },
]

export const PROJECT_STEPS = [
  { title: 'Post the project', text: 'Describe the work, add photos or a voice note, and set the location. Invite people you already trust if you want.' },
  { title: 'Collect quotes', text: 'Professionals and companies send a total, the stages they propose, and how long it takes. Chat before you decide.' },
  { title: 'Award with a written scope', text: 'Stages, amounts and what is included are locked in the app before anyone starts.' },
  { title: 'Approve each stage', text: 'When a stage is done they upload photos. You approve or ask for changes. No reply in seven days and it is approved automatically.' },
  { title: 'Pay for progress', text: 'Pay each stage directly after you approve it, or, where card payments are on, by card before the stage starts — Trova holds it and releases it when you approve.' },
]

export const PRO_STEPS = [
  { title: 'Sign up', text: 'Download the app and choose the professional account.' },
  { title: 'Add services and area', text: 'Pick what you do and where you work. Add photos of past jobs so customers can see your quality.' },
  { title: 'Upload documents', text: 'Your ID and a selfie. Some services also need a licence or insurance before you can receive those jobs.' },
  { title: 'Get approved', text: 'Our team reviews them. Once approved, go online and start receiving requests near you.' },
]

export const SAFETY_LAYERS = [
  { title: 'ID and selfie reviewed', text: 'Our team checks each professional’s ID and a selfie before they can receive jobs. Documents are checked again when they expire.' },
  { title: 'Licences where needed', text: 'Electrical, gas and similar work can require a licence or insurance to be checked first.' },
  { title: 'SOS in one tap', text: 'Shows local emergency numbers and, for urgent home problems such as a gas or water leak, alerts the nearest qualified professional first.' },
  { title: 'Trusted contacts', text: 'Add people you trust to your account so they can be reached in a safety situation.' },
  { title: 'Real reviews only', text: 'Only people who booked a professional can review them — no fake praise.' },
  { title: 'A full record', text: 'Chat, photos and the job timeline stay in the app. Sharing phone numbers in chat is flagged.' },
]

export const FAQ: { q: string; a: string }[] = [
  { q: 'Is Trova available yet?', a: 'The app is coming soon to the App Store and Google Play. This site will link to both as soon as they are live.' },
  { q: 'How much does it cost to use?', a: 'Asking for prices is free and nothing is charged until you agree on one. Each professional sets their own price, and you see it in the app before you decide.' },
  { q: 'How do I pay for a repair?', a: 'For a repair or visit, you pay the agreed price to the professional, in cash, and confirm it in the app. Trova does not take card payments for repairs.' },
  { q: 'How are bigger projects paid?', a: 'Larger work is split into stages. You pay stage by stage: directly to the professional after you approve each stage, or, where card payments are switched on, by card before a stage starts. Trova holds a card payment and releases it to the professional when you approve the stage.' },
  { q: 'What if the work is not right?', a: 'Tell us in the app. You can raise a problem with a job or a project stage, and our team looks at the messages, photos and timeline from both sides before deciding. You can appeal a decision once.' },
  { q: 'How are professionals checked?', a: 'Our team reviews each professional’s ID and a selfie before they can receive jobs. Where a service needs a licence or insurance, that document is checked too. Reviews come only from people who actually booked them.' },
  { q: 'What happens in an emergency?', a: 'The SOS button shows your local emergency numbers and, for urgent home problems such as a gas or water leak, alerts the nearest professional first. If anyone is in danger, always call emergency services yourself.' },
  { q: 'Which languages does it support?', a: 'English, Urdu and Arabic in the app. This site’s legal pages are also available in Urdu.' },
  { q: 'I am a professional. How do I join?', a: 'Download the app, choose the professional account, add your services and area, and upload your documents. Our team reviews them, and you can take jobs once you are approved.' },
  { q: 'How do I delete my account?', a: 'Open Account, then Security, then Delete account in the app. The page “Delete your account” explains what is deleted and what is kept.' },
]
