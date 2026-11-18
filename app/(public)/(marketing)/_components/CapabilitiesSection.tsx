import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Compass, MessageSquare, PenLine, Send } from "lucide-react";

const capabilities = [
  {
    icon: PenLine,
    title: "Write",
    description:
      "Give your ideas shape with headings, images, media, and a cover that makes the story yours.",
  },
  {
    icon: Send,
    title: "Publish",
    description:
      "Save a draft, review your post as readers will see it, and publish when you are ready. You can edit it later, too.",
  },
  {
    icon: MessageSquare,
    title: "Discuss",
    description:
      "Share your thoughts in comments and replies, and receive notifications when readers join the conversation.",
  },
  {
    icon: Compass,
    title: "Discover",
    description:
      "Browse the public Blog by topic or search, and sign in to follow authors and see their posts in your feed.",
  },
];

export function CapabilitiesSection() {
  return (
    <section className="py-16">
      <div className="max-w-7xl mx-auto w-full">
        <div className="text-center mb-12 md:mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-stack">
            From your first draft to your next reader
          </h2>
          <p className="type-lead text-muted-foreground max-w-[60ch] mx-auto">
            Resonance brings writing, publishing, conversation, and discovery
            together.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-subsection">
          {capabilities.map(({ icon: Icon, title, description }) => (
            <Card
              className="surface-panel transition-colors hover:border-input"
              key={title}
            >
              <CardHeader>
                <div className="flex items-center justify-center size-10 rounded-lg bg-muted mb-stack-tight">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="type-card-title">{title}</h3>
              </CardHeader>
              <CardContent className="flex flex-col gap-stack">
                <CardDescription>{description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
