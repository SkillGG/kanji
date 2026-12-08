import { cn } from "cn";
import { useCallback, useEffect, useState } from "react";
import { Spinner } from "../spinnerOn";

export const PageCounter = ({
  maxPages,
  page,
  lengths,
  nextPage,
  prevPage,
  edit,
}: {
  page: number;
  maxPages?: number;
  lengths?: { curPageSize?: number; pageSize: number; full?: number };
  nextPage?: () => void;
  prevPage?: () => void;
  edit?: (n: number) => void;
}) => {
  const [iPage, setIPage] = useState(`${page + 1}`);

  useEffect(() => {
    setIPage(`${page + 1}`);
  }, [page]);

  const handlePageChange = useCallback(() => {
    const intPage = parseInt(iPage);
    if (!isNaN(intPage) && intPage - 1 >= 0 && !(intPage - 1 > (maxPages ?? 0)))
      edit?.(intPage - 1);
  }, [iPage]);

  useEffect(() => {
    const timer = setTimeout(handlePageChange, 3000);
    return () => {
      clearTimeout(timer);
    };
  }, [iPage, handlePageChange]);

  return (
    <>
      <button
        onClick={prevPage}
        disabled={!prevPage || page <= 0}
        className={cn(
          "mx-1 rounded-full border border-slate-600 bg-blue-950 px-4 py-2 text-xl font-bold text-white",
          "shadow-sm transition hover:bg-blue-900 hover:shadow-md active:scale-95 disabled:cursor-not-allowed",
          "disabled:bg-slate-700 disabled:text-slate-400",
          "cursor-pointer",
        )}
        title="Previous Page"
        type="button"
      >
        &lt;
      </button>
      <span
        title={
          lengths
            ? `(${lengths.pageSize * page + 1}
                )-(
                ${
                  lengths.pageSize * page +
                  (lengths.curPageSize ?? lengths.pageSize)
                }
                )`.replace(/[\s\n]/g, "")
            : ""
        }
        className="flex min-w-6 items-center px-2 text-center text-lg font-bold text-blue-200 drop-shadow-sm"
      >
        <input
          disabled={!edit}
          value={iPage}
          className={cn(
            `m-0 w-min p-0 text-center`,
            `focus:outline-0 active:outline-none`,
            `border-b-yellow-500 focus:border-b`,
            `disabled:select-none`,
          )}
          size={iPage.length > 1 ? iPage.length - 1 : 1}
          onKeyDown={(e) => {
            if (e.code === "Enter") {
              handlePageChange();
            } else if (e.code.includes("Key") && !e.ctrlKey) {
              e.preventDefault();
              return;
            }
          }}
          onChange={(e) => {
            setIPage(e.currentTarget.value);
          }}
        />
        /
        {maxPages === undefined ? (
          <>
            <Spinner
              className="inline"
              spinnerStyle={{ className: "w-8 h-8" }}
            />
          </>
        ) : (
          <span className={cn(`pl-2`)}>{maxPages + 1}</span>
        )}
      </span>
      <button
        onClick={nextPage}
        disabled={
          !nextPage || (maxPages === undefined ? true : page > maxPages)
        }
        className={cn(
          "mx-1 rounded-full border border-slate-600 bg-blue-950 px-4 py-2 text-xl font-bold text-white",
          "shadow-sm transition hover:bg-blue-900 hover:shadow-md active:scale-95 disabled:cursor-not-allowed",
          "disabled:bg-slate-700 disabled:text-slate-400",
          "cursor-pointer",
        )}
        title="Next Page"
        type="button"
      >
        &gt;
      </button>
    </>
  );
};
