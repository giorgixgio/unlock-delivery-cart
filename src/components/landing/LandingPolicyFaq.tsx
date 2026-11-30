import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { LANDING_POLICY_REASSURANCE } from '@/lib/storePolicies';
import { NewYearOfferTimer } from './NewYearOffer';

export default function LandingPolicyFaq() {
  return <section aria-label="ხშირად დასმული კითხვები" className="landing-policy-panel py-3">
    <h2 className="text-lg font-extrabold mb-2">ხშირად დასმული კითხვები</h2>
    <Accordion type="single" collapsible>
      {LANDING_POLICY_REASSURANCE.faq.map((item, index) => <AccordionItem key={item.question} value={String(index)} className="border-border">
        <AccordionTrigger className="text-left text-base font-bold min-h-14 gap-3">{item.question}</AccordionTrigger>
        <AccordionContent className="text-base leading-relaxed">{item.answer}</AccordionContent>
      </AccordionItem>)}
    </Accordion>
    <NewYearOfferTimer />
  </section>;
}