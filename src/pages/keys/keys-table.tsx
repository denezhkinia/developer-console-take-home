import type { ApiKey } from "@/api/types";
import { brand } from "@/brands";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Td, Th } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import { formatNanoUsd } from "@/lib/money";
import { keysCopy } from "./keys.copy";
import { isLimitReached } from "./spend-limit";

interface KeysTableProps {
  keys: ApiKey[];
  canRename: boolean;
  canRevoke: boolean;
  onRename: (key: ApiKey) => void;
  onRevoke: (key: ApiKey) => void;
}

export function KeysTable({ keys, canRename, canRevoke, onRename, onRevoke }: KeysTableProps) {
  const { columns } = keysCopy;
  const hasActions = canRename || canRevoke;

  return (
    <Table>
      <thead>
        <tr>
          <Th>{columns.name}</Th>
          <Th>{columns.key}</Th>
          <Th>{columns.createdBy}</Th>
          <Th>{columns.created}</Th>
          <Th>{columns.lastUsed}</Th>
          {brand.features.spendLimits ? <Th>{columns.spent}</Th> : null}
          <Th>{columns.status}</Th>
          {hasActions ? <Th className="text-right">{columns.actions}</Th> : null}
        </tr>
      </thead>
      <tbody>
        {keys.map((key) => (
          <tr key={key.id}>
            <Td className="max-w-56 truncate font-medium">{key.name}</Td>
            <Td className="whitespace-nowrap font-mono text-xs text-muted-foreground">{key.prefix}…</Td>
            <Td className="whitespace-nowrap">{key.created_by.name}</Td>
            <Td className="whitespace-nowrap">{formatDate(key.created_at)}</Td>
            <Td className="whitespace-nowrap">
              {key.last_used_at ? formatDate(key.last_used_at) : keysCopy.neverUsed}
            </Td>
            {brand.features.spendLimits ? <SpendCell apiKey={key} /> : null}
            <Td>
              <Badge tone={key.status === "active" ? "success" : "neutral"}>{keysCopy.status[key.status]}</Badge>
            </Td>
            {hasActions ? (
              <Td className="whitespace-nowrap text-right">
                {key.status === "active" ? (
                  <>
                    {canRename ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={keysCopy.renameLabel(key.name)}
                        onClick={() => onRename(key)}
                      >
                        {keysCopy.rename}
                      </Button>
                    ) : null}
                    {canRevoke ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        aria-label={keysCopy.revokeLabel(key.name)}
                        onClick={() => onRevoke(key)}
                      >
                        {keysCopy.revoke}
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </Td>
            ) : null}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function SpendCell({ apiKey }: { apiKey: ApiKey }) {
  const copy = keysCopy.spend;
  const limit = apiKey.monthly_limit_nano;
  return (
    <Td className="whitespace-nowrap">
      <span className="tabular-nums">{formatNanoUsd(apiKey.spent_this_month_nano)}</span>{" "}
      <span className="text-muted-foreground tabular-nums">
        {limit === null ? copy.noLimit : copy.ofLimit(formatNanoUsd(limit))}
      </span>
      {isLimitReached(apiKey) ? (
        <Badge tone="warning" className="ml-2">
          {copy.limitReached}
        </Badge>
      ) : null}
    </Td>
  );
}
