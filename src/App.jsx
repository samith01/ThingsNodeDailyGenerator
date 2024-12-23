import { useEffect, useRef, useState } from "react";
import SignIn from "./SignIn";
import { Plus, Upload, Trash2, Loader2, Download } from "lucide-react";

function App() {
  const [signedIn, setSignedIn] = useState(false);
  const [deviceDetails, setDeviceDetails] = useState([]);
  const [telemetryData, setTelemetryData] = useState([]);
  const [dates, setDates] = useState({ start: "", end: "" });
  const [calculateTotal, setCalculateTotal] = useState(false); // Add this state
  const [totalDetails, setTotalDetails] = useState({
    entityName: "Total",
    entityType: "DEVICE",
    entityId: "",
    dataKey: "",
  });
  const [deviceCount, setDeviceCount] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [isSignIning, setIsSignIning] = useState(false);
  const [time, setTime] = useState("");
  const [selectedEntries, setSelectedEntries] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [customDataKeys, setCustomDataKeys] = useState([]);
  const sumTotal = useRef(0)

  const [valueType, setValueType] = useState("exact");

  const fetchingDataKey = useRef("");
  const writingDataKey = useRef("");
  const baseURL = "https://cloud.thingsnode.cc";
  const [entityType, setEntityType] = useState("DEVICE");

  const credentials = useRef({
    username: "",
    password: "",
  });
  const token = useRef("");

  const generateDeviceInputs = () => {
    const newDevices = Array.from({ length: deviceCount }, () => ({
      name: "",
      id: "",
    }));
    setDeviceDetails(newDevices);
  };

  const handleImportData = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function (e) {
        const contents = e.target.result;
        try {
          const importedData = csvToJson(contents);
          setTelemetryData(importedData);
        } catch (error) {
          console.error("Error parsing CSV:", error);
          alert("Invalid CSV format. Please ensure it's correctly formatted.");
        }
      };
      reader.readAsText(file);
    }
  };

  const csvToJson = (csv) => {
    const lines = csv.split("\n").filter((line) => line.trim() !== ""); // Ignore empty lines
    const headers = lines[0].split(","); // Split headers by comma

    return lines.slice(1).map((line) => {
      const values = line.split(","); // Split values by comma
      const entry = {};

      headers.forEach((header, index) => {
        const value = values[index]?.trim(); // Trim each value
        if (header.toLowerCase().includes("timestamp")) {
          entry[header.trim()] = parseInt(value, 10);
        } else if (header.toLowerCase().includes("value")) {
          entry[header.trim()] = parseFloat(value);
        } else {
          entry[header.trim()] = value;
        }
      });

      return entry;
    });
  };

  const handleSignIn = async () => {
    setIsSignIning(true);
    try {
      const response = await fetch(
        "https://demo.thingsnode.cc/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify(credentials.current),
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Authentication failed.");
      }

      const data = await response.json();
      token.current = data.token; // Store token
      localStorage.setItem("token", token.current);
      setSignedIn(true);
      setIsSignIning(false);
    } catch (error) {
      alert(error.message);
      setIsSignIning(false);
    }
  };

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    if (storedToken) {
      token.current = storedToken;
      setSignedIn(true);
    }
  }, []);

  const handleDeviceChange = (index, field, value) => {
    const updatedDevices = [...deviceDetails];
    updatedDevices[index][field] = value;
    setDeviceDetails(updatedDevices);
  };

  const handleAddDevicesImport = (e) => {
    const file = e.target.files[0];
    setDeviceDetails([]);
    if (file) {
      const reader = new FileReader();
      reader.onload = function (e) {
        const contents = e.target.result;
        const rows = contents.split("\n").splice(1); // Split by newline and skip header row
        const importedDevices = rows
          .map((row) => {
            const [name, id] = row.split(",");
            return { name, id };
          })
          .filter((device) => device.name && device.id); // Filter out invalid rows
        setDeviceDetails(importedDevices); // Update state with imported devices
      };
      reader.readAsText(file);
    }
  };

  function createDateRanges(start, end) {
    const ranges = [];
    let current = new Date(start);

    while (current <= end) {
      const startOfDay = new Date(current).setHours(0, 0, 0, 0, 0);
      const endOfDay = new Date(current).setHours(23, 59, 59, 999);

      ranges.push({ start: startOfDay, end: endOfDay });
      current.setDate(current.getDate() + 1);
    }

    return ranges;
  }

  const handleExportData = () => {
    if (telemetryData.length === 0) {
      alert("No data to export.");
      return;
    }
    console.log(telemetryData);
    const csvContent =
      "deviceName,entityType,entityId,dataKey,timestamp,value\n" +
      telemetryData
        .map(
          (entry) =>
            `${entry.deviceName},${entry.entityType},${entry.entityId},${entry.dataKey},${entry.timestamp},${entry.value}`
        )
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", "telemetry_data.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  async function fetchTelemetry(deviceId, range) {
    const url = `${baseURL}/api/plugins/telemetry/${entityType}/${deviceId}/values/timeseries?keys=${fetchingDataKey.current}&startTs=${range.start}&endTs=${range.end}`;
    console.log(
      "Fetching start range:",
      new Date(range.start).toLocaleString()
    );
    console.log("Fetching end range:", new Date(range.end).toLocaleString());

    const response = await fetch(url, {
      headers: { "X-Authorization": `Bearer ${token.current}` },
    });

    if (!response.ok) {
      console.error(
        `Failed to fetch data for ${deviceId}:`,
        response.statusText
      );
      return 0;
    }

    const data = await response.json();
    // data = data.map((entry) => {
    //   ts: entry.ts
    //   value: parseInt(entry.value)
    // })
    return data[fetchingDataKey.current]
      ? data[fetchingDataKey.current].sort((a, b) => a.ts - b.ts)
      : [];
  }

  async function mainFetch() {
    setIsFetching(true);
    setTelemetryData([]);
    try {
      const results = [];
      const dateRanges = createDateRanges(
        new Date(dates.start),
        new Date(dates.end)
      );
      const totals = {};

      for (const device of deviceDetails) {
        console.log(`Processing data for device: ${device.name}`);
        let previousEndValue;
        let dailyYield;
        if (valueType === "delta") {
          const previousDayRange = {
            start: new Date(
              new Date(dates.start).getTime() - 86400000
            ).setHours(0, 0, 0, 0),
            end: new Date(new Date(dates.start).getTime() - 86400000).setHours(
              23,
              59,
              59,
              999
            ),
          };
          const dayData = await fetchTelemetry(device.id, previousDayRange);
          previousEndValue =
            dayData.length > 0
              ? parseFloat(dayData[dayData.length - 1].value)
              : 0;
        }
        // Process each date range
        for (const range of dateRanges) {
          // set time to start range date
          const timeToday = new Date(range.start).setHours(
            time.slice(0, 2),
            time.slice(3, 5),
            0,
            0,
            0
          );
          console.log("Time ", timeToday);

          let data;
          if (valueType == "exact") {
            data = await fetchTelemetry(device.id, {
              //start = 1hr behind the end time
              start: new Date(timeToday).getTime() - 3600000,
              end: timeToday,
            });
            console.log("Exact Data: ", data);
          } else {
            data = await fetchTelemetry(device.id, range);
          }
          const endValue =
            data.length > 0
              ? parseFloat(data[data.length - 1].value)
              : previousEndValue;
          const startValue = previousEndValue;

          dailyYield = Math.max(0, endValue - startValue);
          previousEndValue = endValue;

          console.log(
            `Daily Yield for ${device.name} on ${new Date(
              range.start
            ).toLocaleDateString()}: ${dailyYield}`
          );

          results.push({
            deviceName: device.name,
            entityType,
            entityId: device.id,
            dataKey: writingDataKey.current,
            timestamp: timeToday,
            value:
              valueType === "delta"
                ? dailyYield
                : data.length > 0
                ? parseFloat(data[data.length - 1].value)
                : null,
          });

          if (calculateTotal) {
            const dateKey = range.start;
            console.log(dailyYield);
            if (valueType == "exact") {
              if (data.length > 0) {
                totals[dateKey] =
                  (totals[dateKey] || 0) + parseFloat(data[0].value);
              } else {
                totals[dateKey] = totals[dateKey] || 0; // Avoid undefined values
              }
            } else {
              totals[dateKey] = (totals[dateKey] || 0) + dailyYield;
            }
          }
          console.log("");
        }
      }
      if (calculateTotal) {
        console.log("totals: ", totals);
        for (const [dateKey, totalValue] of Object.entries(totals)) {
          const totalTimestamp = Math.floor(
            new Date(parseInt(dateKey)).setHours(
              time.slice(0, 2),
              time.slice(3, 5),
              0,
              0,
              0
            )
          );
          // add to sum total
          sumTotal.current = sumTotal.current + totalValue;
          results.push({
            deviceName: totalDetails.entityName,
            entityType: totalDetails.entityType,
            entityId: totalDetails.entityId,
            dataKey: totalDetails.dataKey,
            timestamp: totalTimestamp,
            value: totalValue,
          });
        }
      }

      console.log("Processed Results:", results);
      setTelemetryData(results);
    } catch (error) {
      console.error("Error fetching data:", error);
      alert("Failed to fetch data. Please try again.");
    } finally {
      setIsFetching(false);
    }
  }

  const handleAddNewRow = () => {
    setCustomDataKeys([
      ...customDataKeys,
      {
        deviceName: "",
        entityType: "",
        entityId: "",
        dataKey: "",
        timestamp: 0,
        value: 0,
      },
    ]);
  };

  const handleTotalSum = () => {
    if (calculateTotal) {
      // add new custom row with value set to the custom total
      setCustomDataKeys([
        ...customDataKeys,
        {
          deviceName: "",
          entityType: "",
          entityId: "",
          dataKey: "",
          timestamp: 0,
          value: sumTotal.current,
        },
      ]);
    } else {
      setCustomDataKeys(updatedCustomDataKeys);
    }
  };

  const handleWrite = async () => {
    setIsWriting(true);
    // append custom data to telementary data

    const updatedTelemetryData = [...telemetryData, ...customDataKeys];
    const entriesToWrite = updatedTelemetryData.filter((entry, entryIndex) => {
      return selectedEntries.includes(entryIndex);
    });

    if (entriesToWrite.length === 0) {
      alert("No data to write.");
      setIsWriting(false);
      return;
    }

    const headers = {
      "Content-Type": "application/json",
      "X-Authorization": `Bearer ${token.current}`,
    };

    try {
      for (const entry of entriesToWrite) {
        const url = `${baseURL}/api/plugins/telemetry/${
          entry.entityType || entityType
        }/${entry.entityId}/timeseries/ANY`;

        const dataToWrite = [
          {
            ts: entry.timestamp,
            values: {
              [`${entry.dataKey}`]: entry.value,
            },
          },
        ];
        console.log(dataToWrite);
        const response = await fetch(url, {
          method: "POST",
          headers: headers,
          body: JSON.stringify(dataToWrite),
        });

        if (!response.ok) {
          throw new Error(
            `HTTP error! status: ${response.status}, URL: ${url}`
          ); // Include URL for debugging
        }
        console.log(
          `Successfully posted data for ${entry.deviceName || entry.entityId}`
        ); // Use deviceName if available
      }
      alert("Data written successfully!");
      setIsWriting(false);
    } catch (error) {
      console.error("Error occurred:", error);
      alert(`Error occurred while posting data: ${error.message}`); // More informative error message
      setIsWriting(false);
    }
  };

  const removeDevice = (index) => {
    const updatedDevices = deviceDetails.filter((_, i) => i !== index);
    setDeviceDetails(updatedDevices);
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      {!signedIn ? (
        <div
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSignIn();
            }
          }}
        >
          <SignIn
            credentials={credentials}
            onSignIn={handleSignIn}
            isSignIning={isSignIning}
          />
        </div>
      ) : (
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="mb-6">
            <div className="flex justify-end mt-4">
              <button
                onClick={() => {
                  setSignedIn(false);
                  localStorage.setItem("token", "");
                }}
                className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded"
              >
                Logout
              </button>
            </div>
            <label
              htmlFor="entityType"
              className="block text-sm font-medium text-gray-700 mb-2"
            >
              Entity Type
            </label>
            <select
              id="entityType"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)} // Handle entity type change
              className="w-full p-3 border border-gray-300 rounded-lg shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition duration-200 ease-in-out"
            >
              <option value="DEVICE">Device</option>
              <option value="ASSET">Asset</option>
            </select>
          </div>

          <div className="bg-white shadow-md rounded-xl p-6">
            <div className="flex space-x-4 mb-4">
              <div className="flex-grow">
                <label
                  htmlFor="deviceCount"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Number of Devices
                </label>
                <input
                  type="number"
                  id="deviceCount"
                  value={deviceCount}
                  onChange={(e) =>
                    setDeviceCount(
                      e.target.value === "" ? "" : Number(e.target.value)
                    )
                  }
                  className="w-full p-2 border rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                  min="0"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={generateDeviceInputs}
                  className="bg-indigo-600 text-white px-2 py-2 rounded-md hover:bg-indigo-700 transition flex items-center"
                >
                  <Plus />
                </button>
              </div>
            </div>
          </div>

          {/* Device List */}
          <div className="bg-white shadow-md rounded-xl overflow-hidden">
            <div className="bg-gray-100 px-6 py-4 border-b flex justify-between items-center">
              <h3 className="text-lg font-semibold text-gray-800">
                Device Details
              </h3>
              <div className="flex items-center space-x-4">
                {/* Import CSV Button */}
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => {
                    handleAddDevicesImport(e);
                    e.target.value = null;
                  }}
                  className="hidden"
                  id="file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition cursor-pointer flex items-center"
                >
                  <Upload className="mr-2" /> Import Devices
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-3 text-left">Device Name</th>
                    <th className="px-6 py-3 text-left">Device ID</th>
                    <th className="px-6 py-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deviceDetails.map((device, index) => (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          value={device.name}
                          onChange={(e) =>
                            handleDeviceChange(index, "name", e.target.value)
                          }
                          className="w-full bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2"
                          placeholder={`Device ${index + 1} Name`}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          value={device.id}
                          onChange={(e) =>
                            handleDeviceChange(index, "id", e.target.value)
                          }
                          className="w-full bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2"
                          placeholder={`Device ${index + 1} ID`}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => removeDevice(index)}
                          className="text-red-500 hover:text-red-700"
                          title="Remove Device"
                        >
                          <Trash2 size={20} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <div className="flex space-x-6">
              {/* Data Key Section */}
              <div className="flex flex-col flex-1">
                <label
                  htmlFor="dataKey"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Fetching Data Key
                </label>
                <input
                  type="text"
                  id="dataKey"
                  onChange={(e) => {
                    fetchingDataKey.current = e.target.value;
                  }}
                  className="p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Writing Data Key
                </label>
                <input
                  type="text"
                  onChange={(e) => {
                    writingDataKey.current = e.target.value;
                  }}
                  className="p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Value Type Section */}
              <div className="flex flex-col w-60">
                <label
                  htmlFor="valueTypeDropdown"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Value Type
                </label>
                <select
                  id="valueTypeDropdown"
                  value={valueType}
                  onChange={(e) => setValueType(e.target.value)}
                  className="p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="exact">Exact Value</option>
                  <option value="delta">Delta Value</option>
                </select>
              </div>
            </div>
          </div>

          {/* Date Range Selector */}
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="startDate"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Start Date and Time
              </label>
              <div className="flex space-x-2">
                <input
                  type="date"
                  id="startDate"
                  value={dates.start}
                  onChange={(e) =>
                    setDates((prev) => ({ ...prev, start: e.target.value }))
                  }
                  className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="endDate"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                End Date
              </label>
              <div className="flex space-x-2">
                <input
                  type="date"
                  id="endDate"
                  value={dates.end}
                  onChange={(e) =>
                    setDates((prev) => ({ ...prev, end: e.target.value }))
                  }
                  className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
                <input
                  type="time"
                  id="endTime"
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-1 gap-1 items-;eft">
            {/* Calculate Total Toggle */}
            <div className="flex items-center space-x-3">
              <label
                htmlFor="calculateTotal"
                className="relative inline-flex items-center cursor-pointer"
              >
                <input
                  type="checkbox"
                  id="calculateTotal"
                  checked={calculateTotal}
                  onChange={() => setCalculateTotal(!calculateTotal)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-gray-200 rounded-full peer-checked:bg-blue-600 peer-focus:ring-2 peer-focus:ring-blue-300 relative">
                  <span
                    className={`absolute left-1 top-1 w-3 h-3 bg-white rounded-full transition-transform transform ${
                      calculateTotal ? "translate-x-5" : ""
                    }`}
                  ></span>
                </div>
                <span className="ml-3 text-sm font-medium text-gray-900">
                  Calculate Total
                </span>
              </label>
            </div>

            {/* Total Entity Details */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="totalEntityType"
                  className="block text-xs font-medium text-gray-600"
                >
                  Entity Type
                </label>
                <select
                  id="totalEntityType"
                  className="w-full p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  disabled={!calculateTotal}
                  onChange={(e) => {
                    setTotalDetails((prevState) => ({
                      ...prevState,
                      entityType: e.target.value,
                    }));
                  }} // Handle entity type change
                >
                  <option value="DEVICE">Device</option>
                  <option value="ASSET">Asset</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="totalEntityName"
                  className="block text-xs font-medium text-gray-600"
                >
                  Entity Name
                </label>
                <input
                  type="text"
                  id="totalEntityName"
                  placeholder="Enter Name"
                  disabled={!calculateTotal}
                  onChange={(e) =>
                    setTotalDetails((prev) => ({
                      ...prev,
                      entityName: e.target.value,
                    }))
                  }
                  className="w-full p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="totalEntityId"
                  className="block text-xs font-medium text-gray-600"
                >
                  Entity ID
                </label>
                <input
                  type="text"
                  id="totalEntityId"
                  placeholder="Enter ID"
                  disabled={!calculateTotal}
                  onChange={(e) =>
                    setTotalDetails((prev) => ({
                      ...prev,
                      entityId: e.target.value,
                    }))
                  }
                  className="w-full p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="totalDataKey"
                  className="block text-xs font-medium text-gray-600"
                >
                  Data Key
                </label>
                <input
                  type="text"
                  id="totalDataKey"
                  disabled={!calculateTotal}
                  onChange={(e) =>
                    setTotalDetails((prev) => ({
                      ...prev,
                      dataKey: e.target.value,
                    }))
                  }
                  placeholder="Enter Data Key"
                  className="w-full p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Fetch Data Button */}
          <button
            onClick={mainFetch}
            disabled={isFetching || deviceDetails.length == 0}
            className={`w-full py-3 px-4 rounded-md transition-colors flex items-center justify-center ${
              isFetching ||
              deviceDetails.length == 0 ||
              (calculateTotal &&
                (totalDetails.entityId == "" || totalDetails.dataKey == ""))
                ? "bg-blue-400 cursor-not-allowed"
                : "bg-blue-600 hover:bg-blue-700"
            } text-white`}
          >
            {isFetching ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Fetching Data...
              </>
            ) : (
              "Fetch Data"
            )}
          </button>
          <div className="flex justify-end mt-4 space-x-4">
            <input
              type="file"
              accept=".csv,.txt" // Accept both .csv and .txt
              onChange={(e) => {
                handleImportData(e);
                e.target.value = null;
              }}
              className="hidden"
              id="import-data"
            />
            <label
              htmlFor="import-data"
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded cursor-pointer flex items-center"
            >
              <Upload className="mr-2 inline-block align-middle" /> Import Data
            </label>
            <button
              onClick={handleExportData}
              disabled={telemetryData.length === 0}
              className={`bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded ${
                telemetryData.length === 0
                  ? "opacity-50 cursor-not-allowed"
                  : ""
              }`}
            >
              <Download className="mr-2 inline-block align-middle" /> Export
              Data
            </button>
          </div>
          <div className="flex items-center space-x-2 bg-gray-100 p-2 rounded-md shadow-sm">
            <input
              type="checkbox"
              id="selectAll"
              checked={selectAll}
              onChange={(e) => {
                const isChecked = e.target.checked;
                setSelectAll(isChecked);
                setSelectedEntries(
                  isChecked ? telemetryData.map((_, index) => index) : []
                );
              }}
              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring focus:ring-blue-400"
            />
            <label
              htmlFor="selectAll"
              className="text-sm font-medium text-gray-700"
            >
              Select All
            </label>
          </div>

          {/* Telemetry Data Table */}
          <div className="bg-white shadow-md rounded-lg overflow-hidden">
            <h3 className="text-lg font-semibold bg-gray-100 p-4 border-b">
              Fetched Telemetry Data
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Device Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Entity Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Device ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Data Key
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Timestamp
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {telemetryData.map((entry, entryIndex) => (
                    <tr
                      key={entryIndex}
                      className={`cursor-pointer transition-colors duration-200 ${
                        selectedEntries.includes(entryIndex)
                          ? "bg-blue-100 "
                          : "hover:bg-gray-50"
                      }`}
                      onClick={() => {
                        if (selectedEntries.includes(entryIndex)) {
                          setSelectedEntries((prev) =>
                            prev.filter((i) => i !== entryIndex)
                          );
                          setSelectAll(false); // Deselect "Select All" if one entry is deselected
                        } else {
                          const updatedEntries = [
                            ...selectedEntries,
                            entryIndex,
                          ];
                          setSelectedEntries(updatedEntries);

                          // If all entries are selected, check "Select All"
                          if (updatedEntries.length === telemetryData.length) {
                            setSelectAll(true);
                          }
                        }
                      }}
                    >
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {entry.deviceName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {entry.entityType}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {entry.entityId}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {entry.dataKey}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {entry.value}
                      </td>
                    </tr>
                  ))}
                  {/* custom data */}

                  {customDataKeys.map((entry, index) => (
                    <tr
                      key={telemetryData.length + index} // Use a unique key
                      className={`cursor-pointer transition-colors duration-200 ${
                        selectedEntries.includes(telemetryData.length + index)
                          ? "bg-blue-100"
                          : "hover:bg-gray-50"
                      }`}
                      onClick={() => {
                        const entryIndex = telemetryData.length + index; // Calculate the correct index
                        if (selectedEntries.includes(entryIndex)) {
                          setSelectedEntries((prev) =>
                            prev.filter((i) => i !== entryIndex)
                          );
                          setSelectAll(false); // Deselect "Select All" if one entry is deselected
                        } else {
                          const updatedEntries = [
                            ...selectedEntries,
                            entryIndex,
                          ];
                          setSelectedEntries(updatedEntries);

                          // If all entries are selected, check "Select All"
                          if (
                            updatedEntries.length ===
                            telemetryData.length + customDataKeys.length
                          ) {
                            setSelectAll(true);
                          }
                        }
                      }}
                    >
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <input
                          type="text"
                          value={entry.deviceName}
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].deviceName =
                              e.target.value;
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-full bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 border-2 rounded-md p-2"
                        />
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {/* drop down select DEVICE OR ASSET */}
                        <select
                          value={entry.entityType}
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].entityType =
                              e.target.value;
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-20 p-1 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-indigo-500  focus:border-indigo-500"
                        >
                          <option value="DEVICE">DEVICE</option>
                          <option value="ASSET">ASSET</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <input
                          type="text"
                          value={entry.entityId}
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].entityId =
                              e.target.value;
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-full bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 border-2 rounded-md p-2"
                        />
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <input
                          type="text"
                          value={entry.dataKey}
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].dataKey =
                              e.target.value;
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-24 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 border-2 rounded-md p-2"
                        />
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {/* date time */}
                        <input
                          type="datetime-local"
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].timestamp = new Date(
                              e.target.value
                            ).getTime();
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-full bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2"
                        />
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <input
                          type="number"
                          value={entry.value}
                          onChange={(e) => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys[index].value = parseFloat(
                              e.target.value
                            );
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="w-32 bg-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 border-2 rounded-md p-1 "
                        />
                      </td>
                      {/* delete button aligned center*/}
                      <td>
                        <button
                          onClick={() => {
                            const updatedCustomDataKeys = [...customDataKeys];
                            updatedCustomDataKeys.splice(index, 1);
                            setCustomDataKeys(updatedCustomDataKeys);
                          }}
                          className="text-red-500 hover:text-red-700 mr-3"
                          title="Remove Row"
                        >
                          <Trash2 size={20} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="w-full px-10 flex items-center space-x-2">
            <div className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded w-10 h-10 flex items-center justify-center">
              {/* add new row to telementary data */}
              <Plus
                className="h-5 w-5 cursor-pointer"
                onClick={handleAddNewRow}
              />
            </div>
            {/* Add Total Sum button */}
            <button
              className={`bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded ${
                telemetryData.length === 0 || isWriting
                  ? "opacity-50 cursor-not-allowed"
                  : ""
              }`}
              disabled={telemetryData.length === 0 || isWriting}
              onClick={handleTotalSum}
            >
              Add Total Sum
            </button>
            <label
              className={`flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 rounded text-center cursor-pointer ${
                (telemetryData.length === 0 && customDataKeys.length == 0 ) || isWriting
                  ? "opacity-50 cursor-not-allowed"
                  : ""
              }`}
              disabled={(telemetryData.length === 0 && customDataKeys.length == 0 )|| isWriting}
              onClick={handleWrite}
            >
              {isWriting ? <Loader2 className="h-5 animate-spin" /> : "Write"}
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
