import { useEffect, useRef, useState } from "react";
import SignIn from "./SignIn";
import { Plus, Upload, Trash2, Loader2, Download } from "lucide-react";

function App() {
  const [signedIn, setSignedIn] = useState(false);
  const [deviceDetails, setDeviceDetails] = useState([]);
  const [telemetryData, setTelemetryData] = useState([]);
  const [dates, setDates] = useState({ start: "", end: "" });
  const [calculateTotal, setCalculateTotal] = useState(false); // Add this state
  const [deviceCount, setDeviceCount] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [time, setTime] = useState("");

  const dataKey = useRef("active_power");
  const baseURL = "https://cloud.thingsnode.cc";
  const [entityType, setEntityType] = useState("DEVICE");

  const credentials = useRef({
    username: "samithfernando539@gmail.com",
    password: "samfer@123",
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
    } catch (error) {
      alert(error.message);
    }
    setSignedIn(true);
  };

  useEffect(() => {
    handleSignIn();
  }, []);

  const handleDeviceChange = (index, field, value) => {
    const updatedDevices = [...deviceDetails];
    updatedDevices[index][field] = value;
    setDeviceDetails(updatedDevices);
  };

  const handleAddDevicesManual = (e) => {
    let devices = [];
    for (let i = 0; i < e.target.value; i++) {
      devices.push({ name: "", id: "" });
    }
    setDeviceDetails(devices);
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

  const handleFetchData = async () => {
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;

    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }

    const devices = deviceDetails.map((device) => device.id); // Get device IDs

    try {
      const data = await fetchTelemetry(
        devices,
        entityType,
        startDate,
        endDate
      );
      setTelemetryData(data); // Store fetched data
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  function createDateRanges(start, end) {
    const ranges = [];
    let current = new Date(start);

    while (current <= end) {
      const startOfDay = new Date(current).setHours(
        time.slice(0, 2),
        time.slice(3, 5),
        0,
        0,
        0
      ); // Set to 6:00 AM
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

    const csvContent =
      "Device Name,Device ID,Timestamp,Value\n" +
      telemetryData
        .map(
          (entry) =>
            `${entry.deviceName},${entry.entityId},${new Date(
              entry.timestamp * 1000
            ).toLocaleString()},${entry.value}`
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
    console.log("Fetching for type ", entityType)
    const url = `${baseURL}/api/plugins/telemetry/${entityType}/${deviceId}/values/timeseries?keys=${dataKey.current}&startTs=${range.start}&endTs=${range.end}`;
    console.log(`Fetching data for ${deviceId} from URL: ${url}`);

    const response = await fetch(url, {
      headers: { "X-Authorization": `Bearer ${token.current}` },
    });

    if (!response.ok) {
      console.error(
        `Failed to fetch data for ${deviceId}:`,
        response.statusText
      );
      return [];
    }

    const data = await response.json();
    console.log(
      `Raw API response for ${deviceId} (${new Date(
        range.start
      ).toLocaleDateString()}):`,
      data
    );

    return data[dataKey.current]
      ? data[dataKey.current].sort((a, b) => a.ts - b.ts)
      : [];
  }

  async function mainFetch() {
    setIsFetching(true);
    setTelemetryData([])
    try {

      const results = [];
      const dateRanges = createDateRanges(
        new Date(dates.start),
        new Date(dates.end)
      );
      const totals = {};

      for (const device of deviceDetails) {
        console.log(`Processing data for device: ${device.name}`);

        let previousEndValue = 0;

        // Process each date range
        for (const range of dateRanges) {
          const data = await fetchTelemetry(device.id, range);
          if (data.length == 0){
            alert("Error fetching data, check entity type and entity id")
            return 
          }
          const endValue =
            data.length > 0
              ? parseFloat(data[data.length - 1].value)
              : previousEndValue;
          const startValue = previousEndValue;

          const dailyYield = Math.max(0, endValue - startValue);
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
            dataKey: dataKey.current,
            timestamp: Math.floor(range.start / 1000),
            value: dailyYield,
          });
          if (calculateTotal) {
            const dateKey = new Date(range.start).toISOString().split("T")[0];
            totals[dateKey] = (totals[dateKey] || 0) + dailyYield;
          }
        }
      }
      if (calculateTotal) {
        for (const [dateKey, totalValue] of Object.entries(totals)) {
          const totalTimestamp = Math.floor(
            new Date(dateKey).setHours(
              time.slice(0, 2),
              time.slice(3, 5),
              0,
              0,
              0
            ) / 1000
          );
          results.push({
            deviceName: "Total",
            entityType,
            entityId: "total",
            dataKey: dataKey.current,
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

  const handleWrite = async () => {
    setIsWriting(true);
    if (telemetryData.length === 0) {
      alert("No data to write.");
      return;
    }

    console.log("HandleWrite");
    console.log(telemetryData);

    const headers = {
      "Content-Type": "application/json",
      "X-Authorization": `Bearer ${token.current}`,
    };

    try {
      for (const entry of telemetryData) {
        const url = `${baseURL}/api/plugins/telemetry/${
          entry.entityType || entityType
        }/${entry.entityId}/timeseries/ANY`;

        const dataToWrite = [
          {
            ts: entry.timestamp * 1000,
            values: {
              [`${dataKey.current}`]: entry.value,
            },
          },
        ];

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
    }
  };

  const removeDevice = (index) => {
    const updatedDevices = deviceDetails.filter((_, i) => i !== index);
    setDeviceDetails(updatedDevices);
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-4xl">
      {!signedIn ? (
        <div className="max-w-md mx-auto bg-white shadow-xl rounded-xl p-8">
          <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
            Login
          </h2>
          <SignIn credentials={credentials} onSignIn={handleSignIn} />
        </div>
      ) : (
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="mb-6">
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
                    setDeviceCount(Math.max(0, parseInt(e.target.value) || 0))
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
                  <Upload className="mr-2" /> Import CSV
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

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="dataKey"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Data Key
              </label>
              <input
                type="text"
                id="dataKey"
                onChange={(e) => {
                  dataKey.current = e.target.value;
                }}
                className="w-full p-3 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center space-x-3">
              <label
                htmlFor="calculateTotal"
                className="relative flex items-center cursor-pointer"
              >
                <input
                  type="checkbox"
                  id="calculateTotal"
                  checked={calculateTotal}
                  onChange={() => setCalculateTotal(!calculateTotal)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                <span className="ml-3 text-sm font-medium text-gray-900">
                  Calculate Total
                </span>
              </label>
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

          {/* Fetch Data Button */}
          <button
            onClick={mainFetch}
            disabled={isFetching}
            className={`w-full py-3 px-4 rounded-md transition-colors flex items-center justify-center ${
              isFetching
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

            <label
              className={`bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded ${
                telemetryData.length === 0 || isWriting
                  ? "opacity-50 cursor-not-allowed"
                  : ""
              }`}
              disabled={telemetryData.length === 0 || isWriting}
              onClick={handleWrite}
            >
              {isWriting ? (
                <>
                  <Loader2 className="h-5 justify-center mt-0.5 animate-spin" />
                </>
              ) : (
                "Write"
              )}
            </label>
          </div>

          {/* Telemetry Data Table */}
          {telemetryData.length > 0 && (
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
                        Device ID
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
                      <tr key={entryIndex} className="hover:bg-gray-50">
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {entry.deviceName}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {entry.entityId}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {new Date(entry.timestamp * 1000).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {entry.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
