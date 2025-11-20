"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { generateIdMapConfig, type Mapping } from "@/lib/mapping-calculator";

export default function Home() {
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [containerId, setContainerId] = useState<string>("");
  const [hostId, setHostId] = useState<string>("");
  const [output, setOutput] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const addMapping = () => {
    const container = parseInt(containerId, 10);
    const host = parseInt(hostId, 10);

    if (isNaN(container) || isNaN(host)) {
      setError("Please enter valid numbers for both Container ID and Host ID");
      return;
    }

    if (container < 0 || container > 65535 || host < 0 || host > 65535) {
      setError("IDs must be between 0 and 65535");
      return;
    }

    // Check for duplicate container IDs
    if (mappings.some((m) => m.containerId === container)) {
      setError(`Container ID ${container} is already mapped`);
      return;
    }

    setError("");
    const newMapping: Mapping = { containerId: container, hostId: host };
    const newMappings = [...mappings, newMapping];
    setMappings(newMappings);
    setContainerId("");
    setHostId("");
    updateOutput(newMappings);
  };

  const removeMapping = (index: number) => {
    const newMappings = mappings.filter((_, i) => i !== index);
    setMappings(newMappings);
    updateOutput(newMappings);
  };

  const updateOutput = (mappingList: Mapping[]) => {
    try {
      const config = generateIdMapConfig(mappingList);
      setOutput(config);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      setOutput("");
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setError("Failed to copy to clipboard");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      addMapping();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold mb-2">LXC UID/GID Mapping Calculator</h1>
          <p className="text-muted-foreground">
            Generate lxc.idmap configuration for Proxmox unprivileged containers
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Input Section */}
          <Card>
            <CardHeader>
              <CardTitle>Add Mapping</CardTitle>
              <CardDescription>
                Map a container UID/GID to a host UID/GID
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="container-id">Container ID</Label>
                <Input
                  id="container-id"
                  type="number"
                  min="0"
                  max="65535"
                  placeholder="e.g., 1005"
                  value={containerId}
                  onChange={(e) => setContainerId(e.target.value)}
                  onKeyPress={handleKeyPress}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="host-id">Host ID</Label>
                <Input
                  id="host-id"
                  type="number"
                  min="0"
                  max="65535"
                  placeholder="e.g., 1005"
                  value={hostId}
                  onChange={(e) => setHostId(e.target.value)}
                  onKeyPress={handleKeyPress}
                />
              </div>
              <Button onClick={addMapping} className="w-full">
                Add Mapping
              </Button>
              {error && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Mappings List */}
          <Card>
            <CardHeader>
              <CardTitle>Current Mappings</CardTitle>
              <CardDescription>
                {mappings.length === 0
                  ? "No mappings added yet"
                  : `${mappings.length} mapping${mappings.length > 1 ? "s" : ""} configured`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {mappings.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Add a mapping to get started
                </p>
              ) : (
                <div className="space-y-2">
                  {mappings.map((mapping, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-muted rounded-md"
                    >
                      <span className="text-sm font-mono">
                        Container {mapping.containerId} → Host {mapping.hostId}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeMapping(index)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    className="w-full mt-4"
                    onClick={() => {
                      setMappings([]);
                      updateOutput([]);
                    }}
                  >
                    Clear All
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Output Section */}
        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Generated Configuration</CardTitle>
                <CardDescription>
                  Copy these lines to your LXC container configuration file
                </CardDescription>
              </div>
              {output && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copyToClipboard}
                >
                  {copied ? "Copied!" : "Copy"}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {output ? (
              <Textarea
                readOnly
                value={output}
                className="font-mono text-sm min-h-[200px]"
              />
            ) : (
              <div className="p-8 text-center text-muted-foreground">
                <p>Add mappings to generate configuration</p>
                <p className="text-xs mt-2">
                  Default mapping: Container 0-65535 → Host 100000-165535
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Info Section */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Unprivileged LXC containers use ID mappings to translate user and
              group IDs between the container and the host. By default, container
              IDs 0-65535 are mapped to host IDs 100000-165535.
            </p>
            <p>
              This calculator helps you create custom mappings. For example, if
              you want container UID 1005 to map to host UID 1005, the calculator
              will generate the necessary lxc.idmap lines that split the default
              range around your custom mapping.
            </p>
            <p className="pt-2">
              <strong>Note:</strong> You&apos;ll also need to add the host IDs to{" "}
              <code className="bg-muted px-1 rounded">/etc/subuid</code> and{" "}
              <code className="bg-muted px-1 rounded">/etc/subgid</code> on the
              host system.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

