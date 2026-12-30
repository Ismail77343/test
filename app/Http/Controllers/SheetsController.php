<?php

namespace App\Http\Controllers;

use App\Modules\Settings\Application\Administration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Reader\XLSX\Reader;
use OpenSpout\Writer\XLSX\Writer;

class SheetsController
{
    public function export(Request $request, string $ext)
    {
        abort_unless($request->user()->status === 'active', 403);
        $rows = $request->validate(['rows' => 'required|array|max:5000', 'rows.*' => 'array|max:40'])['rows'];
        $file = tempnam(storage_path('app'), 'sheet');
        $writer = $ext === 'xlsx' ? new Writer : new \OpenSpout\Writer\CSV\Writer;
        $writer->openToFile($file);
        $keys = array_keys($rows[0]);
        foreach ([array_combine($keys, $keys), ...$rows] as $row) {
            $writer->addRow(Row::fromValues(array_map(function ($key) use ($row) {
                $v = $row[$key] ?? '';
                if (! is_scalar($v)) {
                    return '';
                }

                return is_string($v) && preg_match('/^\s*[=+@-]/', $v) ? "'".$v : $v;
            }, $keys)));
        }
        $writer->close();

        return response()->download($file, 'report.'.$ext)->deleteFileAfterSend();
    }

    public function import(Request $request, Administration $admin)
    {
        $u = $request->user();
        abort_unless($u->status === 'active' && $u->can('manage'), 403);
        $request->validate(['file' => 'required|file|max:1800|extensions:xlsx,csv', 'type' => 'required|string']);
        $file = $request->file('file');
        $reader = strtolower($file->getClientOriginalExtension()) === 'xlsx' ? new Reader : new \OpenSpout\Reader\CSV\Reader;
        try {
            $reader->open($file->getRealPath());
            DB::transaction(function () use ($reader, $request, $admin, $u) {
                $n = 0;
                foreach ($reader->getSheetIterator() as $sheet) {
                    foreach ($sheet->getRowIterator() as $row) {
                        $v = $row->toArray();
                        if (empty($v[0]) || $v[0] === 'name') {
                            continue;
                        }
                        abort_if(++$n > 3000, 422);
                        $admin->run($u, 'catalog', ['type' => $request->input('type'), 'name' => (string) $v[0], 'details' => (string) ($v[1] ?? '')]);
                    }
                }
                activity()->causedBy($u)->withProperties(['count' => $n])->log('import');
            });
        } finally {
            $reader->close();
        }

        return ['ok' => true];
    }
}
