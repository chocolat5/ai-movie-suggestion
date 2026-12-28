import styled from "@emotion/styled";

import type { RunFileInfo } from "./types";

const StyledList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-xs) var(--sp-md);
  margin: 0 0 var(--sp-md);
  list-style: none;

  a {
    color: var(--c-text-sub);
    text-decoration: underline;
  }

  a[aria-current="page"] {
    color: var(--c-text);
    font-weight: 600;
    text-decoration: none;
  }

  a:focus-visible {
    outline: 2px solid var(--c-primary);
    outline-offset: 2px;
  }
`;

interface RunFileListProps {
  files: RunFileInfo[];
  /** the name of the file that is open now */
  openFile: string;
}

export function RunFileList({ files, openFile }: RunFileListProps) {
  return (
    <nav aria-label="Run files">
      <StyledList>
        {files.map(({ name, runCount }) => (
          <li key={name}>
            <a
              href={`?file=${encodeURIComponent(name)}`}
              aria-current={name === openFile ? "page" : undefined}
            >
              {name} ({runCount})
            </a>
          </li>
        ))}
      </StyledList>
    </nav>
  );
}
