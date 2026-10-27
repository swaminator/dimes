"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { suggestTeamNames } from "@/lib/team-names";

/**
 * Asks for the player's neighborhood and suggests "<Neighborhood> <Mascot>" names.
 * Submits the team name as `teamName`; the neighborhood isn't submitted.
 */
export function TeamNameField({ autoFocus }: { autoFocus?: boolean }) {
  const [neighborhood, setNeighborhood] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [teamName, setTeamName] = useState("");

  function suggest(place: string) {
    const names = suggestTeamNames(place);
    setSuggestions(names);
    if (names.length > 0) setTeamName(names[0]);
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="neighborhood">What neighborhood do you live in?</Label>
        <div className="flex gap-2">
          <Input
            id="neighborhood"
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            onKeyDown={(e) => {
              // Enter suggests names instead of submitting the form.
              if (e.key === "Enter") {
                e.preventDefault();
                suggest(neighborhood);
              }
            }}
            placeholder="e.g. Noe Valley"
            autoComplete="off"
            autoFocus={autoFocus}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => suggest(neighborhood)}
            disabled={!neighborhood.trim()}
          >
            {suggestions.length > 0 ? "Shuffle" : "Suggest names"}
          </Button>
        </div>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Suggested team names">
            {suggestions.map((name) => (
              <Button
                key={name}
                type="button"
                size="sm"
                variant={name === teamName ? "default" : "secondary"}
                onClick={() => setTeamName(name)}
              >
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="teamName">Your team name</Label>
        <Input
          id="teamName"
          name="teamName"
          value={teamName}
          onChange={(e) => setTeamName(e.target.value)}
          required
        />
      </div>
    </>
  );
}
