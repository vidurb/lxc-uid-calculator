"use client";

import { useState, useEffect } from "react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  generateIdMapConfig,
  parseRange,
  type Mapping,
} from "@/lib/mapping-calculator";

export default function Home() {
  const [uidMappings, setUidMappings] = useState<Mapping[]>([]);
  const [gidMappings, setGidMappings] = useState<Mapping[]>([]);
  const [activeTab, setActiveTab] = useState<"uid" | "gid">("uid");
  const [containerInput, setContainerInput] = useState<string>("");
  const [hostInput, setHostInput] = useState<string>("");
  const [output, setOutput] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const currentMappings = activeTab === "uid" ? uidMappings : gidMappings;
  const setCurrentMappings =
    activeTab === "uid" ? setUidMappings : setGidMappings;

  const addMapping = () => {
    try {
      setError("");

      // Parse container range
      const containerRange = parseRange(containerInput);
      const hostRange = parseRange(hostInput);

      // Validate ranges
      if (
        containerRange.start < 0 ||
        containerRange.end > 65535 ||
        hostRange.start < 0 ||
        hostRange.end > 65535
      ) {
        setError("IDs must be between 0 and 65535");
        return;
      }

      const containerCount = containerRange.end - containerRange.start + 1;
      const hostCount = hostRange.end - hostRange.start + 1;

      if (containerCount !== hostCount) {
        setError(
          "Container and host ranges must have the same count of IDs"
        );
        return;
      }

      // Check for overlapping ranges
      const hasOverlap = currentMappings.some((m) => {
        return (
          (containerRange.start >= m.containerStart &&
            containerRange.start <= m.containerEnd) ||
          (containerRange.end >= m.containerStart &&
            containerRange.end <= m.containerEnd) ||
          (m.containerStart >= containerRange.start &&
            m.containerStart <= containerRange.end) ||
          (m.containerEnd >= containerRange.start &&
            m.containerEnd <= containerRange.end)
        );
      });

      if (hasOverlap) {
        setError(
          `Container range ${containerRange.start}-${containerRange.end} overlaps with an existing mapping`
        );
        return;
      }

      const newMapping: Mapping = {
        type: activeTab,
        containerStart: containerRange.start,
        containerEnd: containerRange.end,
        hostStart: hostRange.start,
        hostEnd: hostRange.end,
      };

      const newMappings = [...currentMappings, newMapping];
      setCurrentMappings(newMappings);
      setContainerInput("");
      setHostInput("");
      updateOutput(
        activeTab === "uid" ? newMappings : uidMappings,
        activeTab === "gid" ? newMappings : gidMappings
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    }
  };

  const removeMapping = (index: number) => {
    const newMappings = currentMappings.filter((_, i) => i !== index);
    setCurrentMappings(newMappings);
    updateOutput(
      activeTab === "uid" ? newMappings : uidMappings,
      activeTab === "gid" ? newMappings : gidMappings
    );
  };

  const updateOutput = (uidList: Mapping[], gidList: Mapping[]) => {
    try {
      const config = generateIdMapConfig(uidList, gidList);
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

  const formatMappingDisplay = (mapping: Mapping): string => {
    if (mapping.containerStart === mapping.containerEnd) {
      return `Container ${mapping.containerStart} → Host ${mapping.hostStart}`;
    }
    return `Container ${mapping.containerStart}-${mapping.containerEnd} → Host ${mapping.hostStart}-${mapping.hostEnd}`;
  };

  // Initialize output on mount and when mappings change
  useEffect(() => {
    updateOutput(uidMappings, gidMappings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold mb-2">
            LXC UID/GID Mapping Calculator
          </h1>
          <p className="text-muted-foreground">
            Generate lxc.idmap configuration for Proxmox unprivileged containers
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) => {
            setActiveTab(value as "uid" | "gid");
            setError("");
          }}
          className="w-full"
        >
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="uid">UID Mappings</TabsTrigger>
            <TabsTrigger value="gid">GID Mappings</TabsTrigger>
          </TabsList>

          <TabsContent value="uid" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Input Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Add UID Mapping</CardTitle>
                  <CardDescription>
                    Map container UIDs to host UIDs (single ID or range)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="container-input">
                      Container UID (or range)
                    </Label>
                    <Input
                      id="container-input"
                      type="text"
                      placeholder='e.g., 1005 or "1000-2000"'
                      value={containerInput}
                      onChange={(e) => setContainerInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a single number or range (e.g., 1000-2000)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="host-input">Host UID (or range)</Label>
                    <Input
                      id="host-input"
                      type="text"
                      placeholder='e.g., 1005 or "1000-2000"'
                      value={hostInput}
                      onChange={(e) => setHostInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a single number or range (e.g., 1000-2000)
                    </p>
                  </div>
                  <Button onClick={addMapping} className="w-full">
                    Add UID Mapping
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
                  <CardTitle>Current UID Mappings</CardTitle>
                  <CardDescription>
                    {uidMappings.length === 0
                      ? "No UID mappings added yet"
                      : `${uidMappings.length} UID mapping${uidMappings.length > 1 ? "s" : ""} configured`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {uidMappings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Add a UID mapping to get started
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {uidMappings.map((mapping, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-muted rounded-md"
                        >
                          <span className="text-sm font-mono">
                            {formatMappingDisplay(mapping)}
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
                          setUidMappings([]);
                          updateOutput([], gidMappings);
                        }}
                      >
                        Clear All UIDs
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="gid" className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Input Section */}
              <Card>
                <CardHeader>
                  <CardTitle>Add GID Mapping</CardTitle>
                  <CardDescription>
                    Map container GIDs to host GIDs (single ID or range)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="container-input-gid">
                      Container GID (or range)
                    </Label>
                    <Input
                      id="container-input-gid"
                      type="text"
                      placeholder='e.g., 1005 or "1000-2000"'
                      value={containerInput}
                      onChange={(e) => setContainerInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a single number or range (e.g., 1000-2000)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="host-input-gid">Host GID (or range)</Label>
                    <Input
                      id="host-input-gid"
                      type="text"
                      placeholder='e.g., 1005 or "1000-2000"'
                      value={hostInput}
                      onChange={(e) => setHostInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter a single number or range (e.g., 1000-2000)
                    </p>
                  </div>
                  <Button onClick={addMapping} className="w-full">
                    Add GID Mapping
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
                  <CardTitle>Current GID Mappings</CardTitle>
                  <CardDescription>
                    {gidMappings.length === 0
                      ? "No GID mappings added yet"
                      : `${gidMappings.length} GID mapping${gidMappings.length > 1 ? "s" : ""} configured`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {gidMappings.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Add a GID mapping to get started
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {gidMappings.map((mapping, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-muted rounded-md"
                        >
                          <span className="text-sm font-mono">
                            {formatMappingDisplay(mapping)}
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
                          setGidMappings([]);
                          updateOutput(uidMappings, []);
                        }}
                      >
                        Clear All GIDs
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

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
                <Button variant="outline" size="sm" onClick={copyToClipboard}>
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
              This calculator helps you create custom mappings for UIDs and GIDs
              separately. You can map single IDs (e.g., 1005) or ranges (e.g.,
              1000-2000). The calculator will generate the necessary lxc.idmap
              lines that split the default range around your custom mappings.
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
