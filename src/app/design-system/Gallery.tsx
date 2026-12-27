"use client";
import { useState } from "react";
import { BookOpen, ArrowUpRight } from "lucide-react";
import {
  Input,
  Form,
  Select,
  Checkbox,
  Switch,
  DateControl,
  Button,
  Tooltip,
  Tabs,
  Confirmation,
  Drawer,
} from "@/components/ui/Controls";
import {
  Workspace,
  Grid,
  Panel,
  SectionHeader,
  Metric,
  Change,
  Progress,
  PageHeader,
  Feedback,
  SplitPanel,
} from "@/components/ui/Workspace";
import {
  EvidenceCard,
  InsightCard,
  RecommendationCard,
  Uncertainty,
  Indicator,
  Proposal,
} from "@/components/ui/Evidence";
import { TimeSeries, type Point } from "@/components/ui/Series";

const sample: Point[] = [
  { label: "Mon", observed: 0, target: 2, prior: 1 },
  { label: "Tue", observed: 1.5, target: 2, prior: 1.8 },
  { label: "Wed", observed: null, target: 2, prior: 1.4 },
  {
    label: "Thu",
    observed: 2.4,
    target: 2,
    prior: 1.9,
    estimate: 2.4,
    range: [2.4, 2.4],
  },
  { label: "Fri", observed: null, target: 2, estimate: 2, range: [1, 3] },
  { label: "Sat", observed: null, target: 2, estimate: 2.5, range: [1, 4] },
  { label: "Sun", observed: null, target: 2, estimate: 2.2, range: [0.5, 4.5] },
];
export default function Gallery() {
  const [open, setOpen] = useState<"confirm" | "drawer" | null>(null);
  const [progress, setProgress] = useState(35);
  const [message, setMessage] = useState("");
  const close = () => setOpen(null);
  return (
    <Workspace>
      <PageHeader
        title="Design system"
        context={
          <span className="os-kicker">
            Development · Synthetic examples only
          </span>
        }
      />
      <Panel className="os-stack">
        <SectionHeader title="Typography and color" />
        <p>RoutineOS · Personal Intelligence System</p>
        <div className="actions">
          {[
            "primary",
            "intel",
            "success",
            "warning",
            "error",
            "info",
            "muted",
          ].map((name) => (
            <b key={name} style={{ color: "var(--os-" + name + ")" }}>
              {name}
            </b>
          ))}
        </div>
        <div className="actions">
          <Button onClick={() => setOpen("confirm")}>Review example</Button>
          <Button tone="secondary" onClick={() => setOpen("drawer")}>
            Open drawer
          </Button>
          <Button disabled>Disabled</Button>
          <Tooltip text="Synthetic values only">About fixtures</Tooltip>
        </div>
      </Panel>
      <SplitPanel>
        <Panel className="os-stack">
          <SectionHeader title="Synthetic study trajectory" />
          <TimeSeries title="Synthetic study time" data={sample} unit="h" />
          <Uncertainty
            method="Sunday example interval"
            low={0.5}
            high={4.5}
            unit="h"
          />
          <p>
            Monday records zero. Wednesday is missing. Dashed estimates start on
            Thursday.
          </p>
        </Panel>
        <Panel className="os-stack">
          <SectionHeader title="Controls" />
          <Form
            onSubmit={(event) => {
              event.preventDefault();
              setOpen("confirm");
            }}
          >
            <Input label="Task" placeholder="Revision" />
            <Select label="Activity">
              <option>Study</option>
              <option>Reading</option>
            </Select>
            <DateControl label="Day" />
            <Checkbox label="Include a break" />
            <Switch label="Show evidence" />
            <Input
              label="Duration"
              error="Enter a positive number of minutes."
            />
          </Form>
        </Panel>
      </SplitPanel>
      <Grid>
        <Panel className="os-stack">
          <Metric icon={BookOpen} title="Recorded study" value={0} unit="h" />
          <p>
            Monday vs. previous Monday · <Change delta={-1} unit="h" />
          </p>
          <p>
            Thursday vs. previous Thursday · <Change delta={0.5} unit="h" />
          </p>
          <Progress label="Example progress" percent={progress} />
          <Button
            tone="secondary"
            onClick={() => setProgress(progress === 35 ? 85 : 35)}
          >
            Change progress
          </Button>
        </Panel>
        <EvidenceCard
          kind="Observation"
          title="Missing Wednesday"
          source="Synthetic week"
        >
          <p>Three study entries recorded.</p>
        </EvidenceCard>
        <InsightCard
          title="Timing and effort"
          evidence="Synthetic example · insufficient pairs"
        >
          Earlier starts might help.
        </InsightCard>
        <RecommendationCard title="Schedule a break" basis="Synthetic plan">
          <Proposal
            change="Add a 5-minute break."
            onReview={() => setOpen("confirm")}
          />
        </RecommendationCard>
        <Panel className="os-stack">
          <Indicator type="Data" status="Stale · refresh required" />
          <Indicator
            type="Prediction"
            status="Unavailable · too few observations"
          />
          <Indicator type="Tool" status="Waiting for approval" />
          <Indicator type="Model" status="Provider offline" />
        </Panel>
        <EvidenceCard
          kind="Experimental result"
          title="Inconclusive"
          source="Synthetic variants"
        >
          <p>Variant A and B have too few observations.</p>
        </EvidenceCard>
      </Grid>
      <Panel className="os-stack">
        <SectionHeader title="Navigation and feedback" />
        <Tabs
          label="Example state"
          tabs={[
            {
              name: "Loading",
              content: <Feedback kind="loading">Loading evidence…</Feedback>,
            },
            {
              name: "Empty",
              content: <Feedback kind="empty">No entries yet.</Feedback>,
            },
            {
              name: "Error",
              content: (
                <Feedback kind="error">
                  Your plan changed. Reload before saving.
                </Feedback>
              ),
            },
            {
              name: "Offline",
              content: <Feedback kind="offline">You’re offline.</Feedback>,
            },
            {
              name: "Unavailable",
              content: (
                <Feedback kind="unavailable">Permission required.</Feedback>
              ),
            },
          ]}
        />
      </Panel>
      {open === "confirm" && (
        <Confirmation
          title="Confirm example"
          onClose={close}
          onConfirm={() => {
            setMessage("Preview confirmed");
            close();
          }}
        >
          Preview this change using synthetic data only.
        </Confirmation>
      )}
      {open === "drawer" && (
        <Drawer title="Example drawer" onClose={close}>
          <Panel className="os-stack">
            <SectionHeader title="Example drawer" />
            <Button onClick={close}>
              Close <ArrowUpRight size={16} />
            </Button>
          </Panel>
        </Drawer>
      )}
      {message && (
        <Feedback kind="toast">
          {message}{" "}
          <Button tone="secondary" onClick={() => setMessage("")}>
            Dismiss
          </Button>
        </Feedback>
      )}
    </Workspace>
  );
}
