import { ResourceFooter } from "../../resources/resource-chrome";
import type { Metadata } from "next";
import { FlowSteps } from "../flow-steps";
import { ResumeBuilderHeader } from "../resume-builder-header";
import { PaymentStatus } from "./payment-status";

export const metadata: Metadata = {
  title: "Payment confirmation",
  robots: { index: false, follow: false },
};

export default function PaymentConfirmedPage() {
  return (
    <>
      <main data-th3-page="" className="rb-page rb-flow-page">
        <ResumeBuilderHeader />
        <FlowSteps current={4} />
        <section className="rb-centered-stage"><PaymentStatus /></section>
      </main>
      <ResourceFooter />
    </>
  );
}
