import { OdysseyGame } from "../components/OdysseyGame";
import { OnboardingGuide } from "../components/OnboardingGuide";

export const dynamic = "force-static";

export default function Home() {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

  return (
    <>
      <OdysseyGame assetBase={basePath} />
      <OnboardingGuide />
    </>
  );
}
